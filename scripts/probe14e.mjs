// probe14e.mjs — rung-14 counterfactual: AIM-AHEAD (look-ahead) gate approach.
//
// probe14d: 224/228 rival misses are NEVER-CONVERGED — the hull is on the wrong
// side ≥1 s before the judgment and never crosses. The aim law is right in
// intent (red outside, yellow inside) but pure pursuit of the offset point only
// starts converging once the hull is at/near the 9 m gate circle — too late to
// move 2–9 m laterally before the abeam line judges.
//
// Hypothesis: aim at a point A metres PAST the buoy along the tangent, at the
// same correct lateral — the hull sets its line ~1 s early, like a rider
// looking to the mark exit instead of the mark. One constant, zero rng draws,
// lockstep-safe (target math is pure; no rand() calls added or removed).
//
// Variants: ctl (current law), r10 (rivals only, A=10), b6/b10/b14 (both pads).
// Measures: misses + cleans per hull (judged transitions), hull-0 P1 count
// (the win pin), mean finishT, mean field gap behind the head.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const SRC = new URL('../src/games/TidalRush/', import.meta.url).pathname
const OUT = '/tmp/probe14e/'
mkdirSync(OUT, { recursive: true })
writeFileSync(OUT + 'water.js', readFileSync(SRC + 'water.js'))

const RIVAL_OLD = `    const off = (gt.color === 'red' ? 1 : -1) * (c.id === 1 ? 2.3 : 3.6)
    const tx = gt.x + lat.x * off, tz = gt.z + lat.z * off`
const AUTO_OLD = `    const off = gt.color === 'red' ? 2.2 : -2.2
    const tx = gt.x + lat.x * off, tz = gt.z + lat.z * off`

function variant(file, { rival = null, auto = null }) {
    let s = readFileSync(SRC + 'sim.js', 'utf8')
    if (rival !== null) {
        if (!s.includes(RIVAL_OLD)) throw new Error('rival anchor missing')
        s = s.replace(RIVAL_OLD, `    const off = (gt.color === 'red' ? 1 : -1) * (c.id === 1 ? 2.3 : 3.6)
    const tx = gt.x + gt.tangent.x * ${rival} + lat.x * off, tz = gt.z + gt.tangent.z * ${rival} + lat.z * off`)
    }
    if (auto !== null) {
        if (!s.includes(AUTO_OLD)) throw new Error('auto anchor missing')
        s = s.replace(AUTO_OLD, `    const off = gt.color === 'red' ? 2.2 : -2.2
    const tx = gt.x + gt.tangent.x * ${auto} + lat.x * off, tz = gt.z + gt.tangent.z * ${auto} + lat.z * off`)
    }
    writeFileSync(OUT + file, s)
    return import(OUT + file)
}

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const NAMES = ['KAI', 'MAKO', 'TUNDRA']

async function run(name, mod, headMod) {
    const autoPad = (headMod || mod).autoPad
    const res = {
        miss: { KAI: 0, MAKO: 0, TUNDRA: 0 }, clean: { KAI: 0, MAKO: 0, TUNDRA: 0 },
        p1: 0, races: 0, finT: { KAI: [], MAKO: [], TUNDRA: [] }, gaps: [], unfinished: 0,
    }
    for (const seed of SEEDS) for (const bay of BAYS) {
        const gs = mod.makeGame(seed, bay)
        const mem = gs.crafts.map((c) => c.judged.slice())
        let tick = 0
        while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
            mod.step(gs, autoPad(gs))
            tick++
            gs.crafts.forEach((c, i) => {
                for (let gi = 0; gi < c.judged.length; gi++) {
                    if (mem[i][gi] === 0 && c.judged[gi] !== 0) {
                        if (c.judged[gi] === -1) res.miss[c.name]++
                        else res.clean[c.name]++
                    }
                }
                mem[i] = c.judged.slice()
            })
        }
        res.races++
        const head = gs.crafts[0]
        if (head.finished && gs.rank === 1) res.p1++
        for (const c of gs.crafts) {
            if (c.finished) res.finT[c.name].push(c.finishT)
            else res.unfinished++
        }
        if (head.finished && gs.crafts.every((c) => c.finished)) {
            res.gaps.push(gs.crafts.slice(1).reduce((s, c) => s + (c.finishT - head.finishT), 0) / 2)
        }
    }
    const mean = (a) => (a.length ? (a.reduce((s, v) => s + v, 0) / a.length).toFixed(1) : '—')
    const totMiss = NAMES.reduce((s, n) => s + res.miss[n], 0)
    console.log(
        `${name.padEnd(5)} miss KAI ${String(res.miss.KAI).padStart(3)} MAKO ${String(res.miss.MAKO).padStart(3)} TUNDRA ${String(res.miss.TUNDRA).padStart(3)} (Σ${String(totMiss).padStart(3)})  ` +
        `clean Σ${NAMES.reduce((s, n) => s + res.clean[n], 0)}  P1 ${res.p1}/${res.races}  ` +
        `finT ${NAMES.map((n) => mean(res.finT[n])).join('/')}  gap ${mean(res.gaps)}  unf ${res.unfinished}`
    )
}

const ctl = await variant('sim_ctl.js', {})
await run('ctl', ctl)
const r10 = await variant('sim_r10.js', { rival: 10 })
await run('r10', r10, ctl) // head stays the plain baseline: isolates the rival law
for (const A of [6, 10, 14]) {
    const m = await variant(`sim_b${A}.js`, { rival: A, auto: A })
    await run(`b${A}`, m)
}