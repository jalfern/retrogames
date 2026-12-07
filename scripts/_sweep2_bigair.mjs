// throwaway sweep v3 — steer-kill capped at z<Z, does the ride still win at mid-band rise?
import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { botPad, makeBot, WP_AIR } from '../src/games/GrindCity/probeplanner.js'

const drive = (seed, { gate, aim, kill, kz }) => {
    globalThis.PG10 = 9
    globalThis.PG = gate
    globalThis.PKILL = kill
    globalThis.PKILLZ = kz
    WP_AIR[0].x = aim
    const s = makeGame(seed, 'run'); s.phase = 'play'
    const bot = makeBot(12)
    let t = 0, bail = false, rise = 0
    while (t < 7200 && !s.done) {
        const p = botPad(stateOf(s), bot)
        const bf = { air: s.air, launchY: s.launchY, airTop: s.airTop }
        step(s, p)
        for (const e of s.events.splice(0, s.events.length)) if (e === 'bail' || e.startsWith('bail:')) bail = true
        if (bf.air && !s.air) rise = Math.max(rise, Math.round((bf.airTop - bf.launchY) * 100) / 100)
        t++
    }
    return { win: !!s.won, bail, rise, score: s.score, t, letters: Object.keys(s.letters ?? {}).filter((k) => s.letters[k]).join('') }
}

const rows = []
for (const gate of [9, 10]) {
    for (let aim = 4.3; aim <= 5.001; aim = Math.round((aim + 0.05) * 100) / 100) {
        for (const kz of [4.5, 5.0, 5.5, 6.0, 7.0]) {
            const r = drive(7, { gate, aim, kill: 99, kz })
            rows.push(`gate=${gate} aim=${aim.toFixed(2)} kz=${kz} rise=${r.rise} win=${r.win} bail=${r.bail} score=${r.score} t=${r.t} L=${r.letters}`)
        }
    }
}
console.log(rows.filter((r) => r.includes('rise=1.3') || r.includes('rise=1.4') || r.includes('rise=1.5') || r.includes('rise=1.6')).join('\n'))
console.log('wins with rise>=1.31:', rows.filter((r) => r.includes('win=true') && !r.includes('rise=1.3 ') && !r.includes('rise=1.2') && !r.includes('rise=1.0') && !r.includes('rise=1.1')).length)
