// throwaway probe (delete before commit) — hunt a MID-BAND Big Air line (rise 1.31–1.89)
// that WINS, on the WP_AIR family with earlier press gates and optional brake.
import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { botPad, makeBot, WP_AIR } from '../src/games/GrindCity/probeplanner.js'

const drive = (seed, { gate, aim, brake }) => {
    globalThis.PG10 = 9
    globalThis.PG = gate
    WP_AIR[0].x = aim
    globalThis.PAIM = aim
    globalThis.PBRAKE = brake ? 1 : 0
    globalThis.PBRAKE_V = brakeV
    const s = makeGame(seed, 'run'); s.phase = 'play'
    const bot = makeBot(12)
    let t = 0, bail = false, rise = 0, maxRot = 0
    while (t < 7200 && !s.done) {
        const p = botPad(stateOf(s), bot)
        const bf = { air: s.air, launchY: s.launchY, airTop: s.airTop }
        step(s, p)
        for (const e of s.events.splice(0, s.events.length)) {
            if (e === 'bail' || e.startsWith('bail:')) bail = true
            const w = e.match(/^trick:([^:]+):/)
            if (w && w[1] === 'Big Air' && bf.air) rise = Math.max(rise, Math.round((bf.airTop - bf.launchY) * 100) / 100)
        }
        if (s.air && s.airTrick) maxRot = Math.max(maxRot, Math.abs(s.airTrick.rot))
        t++
    }
    return { win: !!s.won, bail, rise, score: s.score, t, rot: Math.round(maxRot) }
}

let brakeV = 0
const seeds = [7]
for (const gate of [7, 8, 9, 10]) {
    for (const aim of [4.35, 4.45, 4.55, 4.6, 4.7, 4.8, 4.9]) {
        const brake = gate <= 8
        for (const bv of (brake ? [0, 6.5, 7.5, 8.5] : [0])) {
            brakeV = bv
            const rs = seeds.map((sd) => drive(sd, { gate, aim, brake }))
            const r = rs[0]
            console.log(`gate=${gate} aim=${aim.toFixed(2)} brake=${brake ? '>' + bv : 'off'} win=${r.win} bail=${r.bail} rise=${r.rise} score=${r.score} t=${r.t} rot=${r.rot}`)
        }
    }
}
