// probe15b.mjs — rung 15 candidate shapes, measured on the 24-race protocol.
//
// probe15 diagnosis: 149/162 misses are WIDE (outside the ellipse) at judgment,
// 97/100 of gate 3; rivals are 118/162; 117/134 launched already wrong-side —
// the disease is upstream chord-drift through the major-axis bulge, and the
// 20 m ease window + saturated steer cannot flip the heading before the
// judgment line. Shapes:
//   W1  staging: wrong side, 20–55 m out ⇒ aim 18 m UPSTREAM of the buoy on a
//       doubled correct-side offset — square up early, heading flipped before
//       passage (aim-AHEAD lost in rung 14; upstream is the untried direction).
//   W2  early ease: SQ_EASE_R 20 → 35 (same floor law, longer runway).
//   W3  course-line lookahead: >25 m from the gate ⇒ aim at the ellipse line
//       ~22 m ahead (pure pursuit holds the line through the bulge); near the
//       gate the plain buoy+offset target takes over.
//   W4  W1 + W2 combined.
// All rival-only (autoPad/head untouched), zero rng draws added.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const SRC = new URL('../src/games/TidalRush/', import.meta.url).pathname
const OUT = '/tmp/probe15b/'
mkdirSync(OUT, { recursive: true })
writeFileSync(OUT + 'water.js', readFileSync(SRC + 'water.js'))

const A1 = `    const tx = gt.x + lat.x * off, tz = gt.z + lat.z * off
    const want = Math.atan2(tx - c.x, tz - c.z)`
const A2 = `    if (!c.airborne && c.trickArmed === 0 && dGate < SQ_EASE_R
        && sqCorrect < 0 && c.speed > SQ_EASE_V) {`

const STAGE = (code) => `    let tx = gt.x + lat.x * off, tz = gt.z + lat.z * off
${code}
    const want = Math.atan2(tx - c.x, tz - c.z)`

const variants = {
    W1: [[A1, STAGE(`    {
        const stD = Math.hypot(gt.x - c.x, gt.z - c.z)
        const stCorr = (gt.color === 'red' ? 1 : -1) * ((c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z)
        if (stCorr < 0 && stD > 20 && stD < 55 && !c.airborne) {
            tx = gt.x - gt.tangent.x * 18 + lat.x * off * 2
            tz = gt.z - gt.tangent.z * 18 + lat.z * off * 2
        }
    }`)]],
    W2: [[A2, A2.replace('SQ_EASE_R', '35')]],
    W3: [[A1, STAGE(`    {
        const stD = Math.hypot(gt.x - c.x, gt.z - c.z)
        if (stD > 25) {
            const pts = gs.course.pts
            let bi = 0, bd = Infinity
            for (let k = 0; k < pts.length; k++) {
                const dd = (pts[k].x - c.x) * (pts[k].x - c.x) + (pts[k].z - c.z) * (pts[k].z - c.z)
                if (dd < bd) { bd = dd; bi = k }
            }
            const li = (bi + 40) % pts.length
            tx = pts[li].x; tz = pts[li].z
        }
    }`)]],
    W4: [[A1, STAGE(`    {
        const stD = Math.hypot(gt.x - c.x, gt.z - c.z)
        const stCorr = (gt.color === 'red' ? 1 : -1) * ((c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z)
        if (stCorr < 0 && stD > 20 && stD < 55 && !c.airborne) {
            tx = gt.x - gt.tangent.x * 18 + lat.x * off * 2
            tz = gt.z - gt.tangent.z * 18 + lat.z * off * 2
        }
    }`)], [A2, A2.replace('SQ_EASE_R', '35')]],
}

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const NAMES = ['KAI', 'MAKO', 'TUNDRA']

async function run(name, mod) {
    const res = {
        miss: { KAI: 0, MAKO: 0, TUNDRA: 0 }, missYellow: 0, missG3: 0, clean: 0,
        p1: 0, races: 0, finT: { KAI: [], MAKO: [], TUNDRA: [] }, gaps: [], wide: 0,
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
        `${name.padEnd(4)} miss KAI ${String(res.miss.KAI).padStart(3)} MAKO ${String(res.miss.MAKO).padStart(3)} TUNDRA ${String(res.miss.TUNDRA).padStart(3)} (Σ${String(totMiss).padStart(3)})  ` +
        `yellow ${String(res.missYellow).padStart(3)}  g3 ${String(res.missG3).padStart(3)}  wide ${res.wide}  clean ${res.clean}  ` +
        `P1 ${res.p1}/${res.races}  finT ${NAMES.map((n) => mean(res.finT[n])).join('/')}  gap ${mean(res.gaps)}`
    )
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

await run('ctl', await import(SRC + 'sim.js'))
for (const [name, edits] of Object.entries(variants)) {
    await run(name, await apply(name, edits))
}