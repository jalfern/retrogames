// probe15c.mjs — refine the winning W4 shape: staging margin, offset doubling,
// upstream distance — with a per-gate/per-color miss breakdown (W4 traded
// yellow 156→47 for red 6→23; where do the red misses live?).
// Shapes (all on top of W4 = staging + SQ_EASE_R 35):
//   W4  baseline combo (staging: wrong, 20–55 m, 18 m upstream, offset ×2)
//   W5  W4 + margin: stage only when wrong by more than 2 m
//   W6  W4 + single offset (no ×2)
//   W7  W4 + 12 m upstream
//   W8  W4 + 26 m upstream
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const SRC = new URL('../src/games/TidalRush/', import.meta.url).pathname
const OUT = '/tmp/probe15c/'
mkdirSync(OUT, { recursive: true })
writeFileSync(OUT + 'water.js', readFileSync(SRC + 'water.js'))

const A1 = `    const tx = gt.x + lat.x * off, tz = gt.z + lat.z * off
    const want = Math.atan2(tx - c.x, tz - c.z)`
const A2 = `    if (!c.airborne && c.trickArmed === 0 && dGate < SQ_EASE_R
        && sqCorrect < 0 && c.speed > SQ_EASE_V) {`
const EASE35 = A2.replace('SQ_EASE_R', '35')

const stage = (margin, mult, up) => `    let tx = gt.x + lat.x * off, tz = gt.z + lat.z * off
    {
        const stD = Math.hypot(gt.x - c.x, gt.z - c.z)
        const stCorr = (gt.color === 'red' ? 1 : -1) * ((c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z)
        if (stCorr < ${margin} && stD > 20 && stD < 55 && !c.airborne) {
            tx = gt.x - gt.tangent.x * ${up} + lat.x * off * ${mult}
            tz = gt.z - gt.tangent.z * ${up} + lat.z * off * ${mult}
        }
    }
    const want = Math.atan2(tx - c.x, tz - c.z)`

const variants = {
    W4: [[A1, stage(0, 2, 18)], [A2, EASE35]],
    W5: [[A1, stage(-2, 2, 18)], [A2, EASE35]],
    W6: [[A1, stage(0, 1, 18)], [A2, EASE35]],
    W7: [[A1, stage(0, 2, 12)], [A2, EASE35]],
    W8: [[A1, stage(0, 2, 26)], [A2, EASE35]],
}

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const NAMES = ['KAI', 'MAKO', 'TUNDRA']

async function run(name, mod) {
    const res = {
        miss: { KAI: 0, MAKO: 0, TUNDRA: 0 }, red: 0, yellow: 0, clean: 0,
        p1: 0, races: 0, finT: { KAI: [], MAKO: [], TUNDRA: [] }, gaps: [], wide: 0,
        byGate: {}, byGateColor: {},
    }
    for (const seed of SEEDS) for (const bay of BAYS) {
        const gs = mod.makeGame(seed, bay)
        const mem = gs.crafts.map((c) => c.judged.slice())
        let tick = 0
        while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
            mod.step(gs, mod.autoPad(gs))
            tick++
            gs.crafts.forEach((c, i) => {
                for (let gi = 0; gi < c.judged.length; gi++) {
                    if (mem[i][gi] === 0 && c.judged[gi] !== 0) {
                        if (c.judged[gi] === -1) {
                            res.miss[c.name]++
                            const col = gs.course.gates[gi].color
                            res[col]++
                            res.byGate[gi] = (res.byGate[gi] || 0) + 1
                            const k = `${gi}${col === 'red' ? 'R' : 'Y'}`
                            res.byGateColor[k] = (res.byGateColor[k] || 0) + 1
                            const phi = Math.atan2(c.z, c.x)
                            const rc = 1 / Math.sqrt((Math.cos(phi) / 74) ** 2 + (Math.sin(phi) / 46) ** 2)
                            if (Math.hypot(c.x, c.z) - rc > 0) res.wide++
                        } else res.clean++
                    }
                }
                mem[i] = c.judged.slice()
            })
        }
        res.races++
        const head = gs.crafts[0]
        if (head.finished && gs.rank === 1) res.p1++
        for (const c of gs.crafts) if (c.finished) res.finT[c.name].push(c.finishT)
        if (head.finished && gs.crafts.every((c) => c.finished)) {
            res.gaps.push(gs.crafts.slice(1).reduce((s, c) => s + (c.finishT - head.finishT), 0) / 2)
        }
    }
    const mean = (a) => (a.length ? (a.reduce((s, v) => s + v, 0) / a.length).toFixed(1) : '—')
    const totMiss = NAMES.reduce((s, n) => s + res.miss[n], 0)
    console.log(
        `${name} miss KAI ${String(res.miss.KAI).padStart(3)} MAKO ${String(res.miss.MAKO).padStart(3)} TUNDRA ${String(res.miss.TUNDRA).padStart(3)} (Σ${String(totMiss).padStart(3)})  ` +
        `yellow ${String(res.yellow).padStart(3)} red ${String(res.red).padStart(2)}  wide ${res.wide} clean ${res.clean}  ` +
        `P1 ${res.p1}/${res.races} finT ${NAMES.map((n) => mean(res.finT[n])).join('/')} gap ${mean(res.gaps)}`)
    console.log(`     byGate ${JSON.stringify(res.byGate)}  byGateColor ${JSON.stringify(res.byGateColor)}`)
}

async function apply(name, edits) {
    let s = readFileSync(SRC + 'sim.js', 'utf8')
    for (const [anchor, replacement] of edits) {
        if (!s.includes(anchor)) throw new Error(`${name}: anchor missing`)
        s = s.replace(anchor, replacement)
    }
    const file = `sim_${name}.js`
    writeFileSync(OUT + file, s)
    return import(OUT + file)
}

for (const [name, edits] of Object.entries(variants)) {
    await run(name, await apply(name, edits))
}