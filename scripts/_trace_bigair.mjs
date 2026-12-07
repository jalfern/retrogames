// throwaway trace — where does the gate-7 mid-band ride die?
import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { botPad, makeBot, WP_AIR } from '../src/games/GrindCity/probeplanner.js'

globalThis.PG10 = 9
globalThis.PG = 7
WP_AIR[0].x = 4.6
const s = makeGame(7, 'run'); s.phase = 'play'
const bot = makeBot(12)
let t = 0
while (t < 7200 && !s.done) {
    const p = botPad(stateOf(s), bot)
    step(s, p)
    const ev = s.events.splice(0, s.events.length)
    const interesting = ev.filter((e) => !e.startsWith('gem') && !e.startsWith('letter'))
    if (t % 50 === 0 || interesting.length || (p.a && !s.air)) {
        console.log(`t=${t} i=${bot.i} gseq=${bot.gseq} seq=${bot.seq} x=${s.x.toFixed(1)} z=${s.z.toFixed(1)} y=${(s.y ?? 0).toFixed(2)} sp=${s.speed.toFixed(2)} vy=${(s.vy ?? 0).toFixed(2)} air=${s.air ? 1 : 0} grind=${s.grinding ? 1 : 0} man=${s.manual ? 1 : 0} slope=${(s.slope ?? 0).toFixed(2)} hdg=${(((s.heading ?? 0) * 180 / Math.PI) % 360).toFixed(0)} a=${p.a ? 1 : 0} b=${p.b ? 1 : 0} L=${p.left ? 1 : 0} R=${p.right ? 1 : 0} ${interesting.join(' ')}`)
    }
    t++
}
console.log(`END t=${t} win=${s.won} score=${s.score} x=${s.x.toFixed(1)} z=${s.z.toFixed(1)} sp=${s.speed.toFixed(2)} letters=${s.lettersBanked ?? '?'}`)
