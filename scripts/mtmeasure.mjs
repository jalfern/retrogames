// mtmeasure — throwaway tuner for the #7045 mini-turbo thresholds.
// Runs the autopilot win race, logs mini events per kart and the
// driftT-peak histogram, plus win/pace sanity. Not a gate; delete after.
import { makeGame, step, CFG, LAPS } from '../src/games/MarioKart/sim.js'
import { decide } from '../src/games/MarioKart/planner.js'

const g = makeGame()
const minis = { PLAYER: { 1: 0, 2: 0 }, others: 0 }
const peaks = []            // driftT at every drift release, per kart
const playerReleases = []   // driftT at PLAYER releases only
let capBreaches = 0
let ticks = 0
const cap = CFG.top + CFG.boostOver
while (!g.end && ticks < 60 * 60 * 12) {
    const inp = decide(g)
    const before = g.karts.map((k) => ({ driftT: k.driftT, v: k.v }))
    step(g, inp)
    ticks++
    for (let i = 0; i < g.karts.length; i++) {
        const k = g.karts[i]
        if (before[i].driftT > 0 && k.driftT === 0 && !k.spinT) {
            peaks.push(before[i].driftT)
            if (i === 0) playerReleases.push(before[i].driftT)
        }
        if (k.v > cap + 0.5) capBreaches++
    }
    for (const ev of g.events) {
        if (ev.e === 'mini') {
            if (ev.who === 'PLAYER') minis.PLAYER[ev.lvl]++
            else minis.others++
        }
    }
    g.events.length = 0
}
const P = g.karts[0]
console.log(`end=${g.end} player place=${P.place} finishT=${P.finishT} laps=${P.lapTimes.length} lapTimes=${P.lapTimes.join(',')}`)
console.log(`player minis: lvl1=${minis.PLAYER[1]} lvl2=${minis.PLAYER[2]}  rival minis=${minis.others}  capBreaches=${capBreaches}`)
const hist = (arr) => {
    const h = {}
    for (const n of arr) h[n] = (h[n] || 0) + 1
    return Object.entries(h).sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${v}`).join(' ')
}
console.log(`player driftT releases: n=${playerReleases.length}  ${hist(playerReleases)}`)
peaks.sort((a, b) => a - b)
const q = (p) => peaks[Math.floor(peaks.length * p)] ?? NaN
console.log(`all releases: n=${peaks.length} median=${q(0.5)} p75=${q(0.75)} p90=${q(0.9)} p99=${q(0.99)} max=${peaks[peaks.length - 1]}`)
