// probe14h.mjs — rung-14 counterfactual: the SQUARE-UP law (rivals only).
//
// probe14f/g: 219/228 misses are YELLOW gates, 57% at gate 3 (the tight curve
// by the major-axis end where the aim flips outside→inside over a 28 m chord).
// The failing hull rides FULL rudder (steer saturated) and still arrives 8 m
// wide: pure pursuit is turn-rate limited (radius = speed / ~0.93 rad/s) and
// the corner lift only CAPS speed, it never sheds it. A rider squares up to
// the mark: brake (the 10 m/s² anchor) while the buoy is close and the hull
// is still on the wrong side; release the moment the side is won.
//
// Variants: (SQUARE_R, margin) — brake when dGate < R && correct < M &&
// speed > 7 && !airborne && trickArmed === 0, throttle capped 0.5.
// Head (autoPad) stays the plain baseline: the win pin proves the course.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const SRC = new URL('../src/games/TidalRush/', import.meta.url).pathname
const OUT = '/tmp/probe14h/'
mkdirSync(OUT, { recursive: true })
writeFileSync(OUT + 'water.js', readFileSync(SRC + 'water.js'))

const ANCHOR = `    if (!c.airborne && c.vy > 0) c.trickArmed = 0
    const b = c.boost > 0.5 && Math.abs(d) < 0.25 && !c.finished`

function variant(file, { R, M }) {
    let s = readFileSync(SRC + 'sim.js', 'utf8')
    if (!s.includes(ANCHOR)) throw new Error('anchor missing')
    s = s.replace(ANCHOR, `    if (!c.airborne && c.vy > 0) c.trickArmed = 0
    // SQUARE-UP (probe14h variant R=${R} M=${M})
    {
        const dGate = Math.hypot(gt.x - c.x, gt.z - c.z)
        const sqLat = (c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z
        const sqCorrect = (gt.color === 'red' ? 1 : -1) * sqLat
        if (dGate < ${R} && sqCorrect < ${M} && c.speed > 7) {
            brake = true
            throttle = Math.min(throttle, 0.5)
        }
    }
    const b = c.boost > 0.5 && Math.abs(d) < 0.25 && !c.finished`)
    writeFileSync(OUT + file, s)
    return import(OUT + file)
}

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const NAMES = ['KAI', 'MAKO', 'TUNDRA']

async function run(name, mod) {
    const res = {
        miss: { KAI: 0, MAKO: 0, TUNDRA: 0 }, missYellow: 0, missG3: 0, clean: 0,
        p1: 0, races: 0, finT: { KAI: [], MAKO: [], TUNDRA: [] }, gaps: [], brakeTicks: 0,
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
                            if (gs.course.gates[gi].color === 'yellow') res.missYellow++
                            if (gi === 3) res.missG3++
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
        `${name.padEnd(6)} miss KAI ${String(res.miss.KAI).padStart(3)} MAKO ${String(res.miss.MAKO).padStart(3)} TUNDRA ${String(res.miss.TUNDRA).padStart(3)} (Σ${String(totMiss).padStart(3)})  ` +
        `yellow ${String(res.missYellow).padStart(3)}  g3 ${String(res.missG3).padStart(3)}  clean ${res.clean}  ` +
        `P1 ${res.p1}/${res.races}  finT ${NAMES.map((n) => mean(res.finT[n])).join('/')}  gap ${mean(res.gaps)}`
    )
}

const ctl = await import('/tmp/probe14e/sim_ctl.js') // reuse probe14e's control copy
await run('ctl', ctl)
for (const [R, M] of [[20, 0], [30, 0], [15, 0], [20, 1], [25, 0.5]]) {
    const m = await variant(`sim_s${R}_${String(M).replace('.', '')}.js`, { R, M })
    await run(`R${R}/M${M}`, m)
}