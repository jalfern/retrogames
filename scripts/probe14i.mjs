// probe14i.mjs — BOUNDED square-up: shed the excess speed once, never crawl.
//
// probe14h: continuous wrong-side braking fixed the sides (Σ228→55-75) but the
// rivals crawled (finT +27-40 s) — the 10 m/s² anchor plus release-at-correct
// oscillates the hull through the whole segment. Net loss: the brake costs more
// than the misses it saves.
//
// Bounded shapes:
//   B1  brake only while speed > SB (shed 13→SB once; below SB the law sleeps —
//       the corner lift's 9.4 cap then holds the coast) — dGate < R, wrong side.
//   B2  no anchor: drag-limited ease, throttle floor TF while fast + wrong + close.
//   B3  B1 with a margin (wrong by > M metres).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const SRC = new URL('../src/games/TidalRush/', import.meta.url).pathname
const OUT = '/tmp/probe14i/'
mkdirSync(OUT, { recursive: true })
writeFileSync(OUT + 'water.js', readFileSync(SRC + 'water.js'))

const ANCHOR = `    if (!c.airborne && c.vy > 0) c.trickArmed = 0
    const b = c.boost > 0.5 && Math.abs(d) < 0.25 && !c.finished`

function variant(file, code) {
    let s = readFileSync(SRC + 'sim.js', 'utf8')
    if (!s.includes(ANCHOR)) throw new Error('anchor missing')
    s = s.replace(ANCHOR, `    if (!c.airborne && c.vy > 0) c.trickArmed = 0
${code}
    const b = c.boost > 0.5 && Math.abs(d) < 0.25 && !c.finished`)
    writeFileSync(OUT + file, s)
    return import(OUT + file)
}

const PRE = `    const dGate = Math.hypot(gt.x - c.x, gt.z - c.z)
    const sqLat = (c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z
    const sqCorrect = (gt.color === 'red' ? 1 : -1) * sqLat`

const variants = {
    B1: `${PRE}
    if (!c.airborne && c.trickArmed === 0 && dGate < 20 && sqCorrect < 0 && c.speed > 11) {
        brake = true
        throttle = Math.min(throttle, 0.5)
    }`,
    B2: `${PRE}
    if (!c.airborne && c.trickArmed === 0 && dGate < 20 && sqCorrect < 0 && c.speed > 10) {
        throttle = Math.min(throttle, 0.3)
    }`,
    B3: `${PRE}
    if (!c.airborne && c.trickArmed === 0 && dGate < 20 && sqCorrect < 1 && c.speed > 11) {
        brake = true
        throttle = Math.min(throttle, 0.5)
    }`,
    B4: `${PRE}
    if (!c.airborne && c.trickArmed === 0 && dGate < 26 && sqCorrect < 0 && c.speed > 10.5) {
        brake = true
        throttle = Math.min(throttle, 0.5)
    }`,
}

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const NAMES = ['KAI', 'MAKO', 'TUNDRA']

async function run(name, mod) {
    const res = {
        miss: { KAI: 0, MAKO: 0, TUNDRA: 0 }, missYellow: 0, missG3: 0, clean: 0,
        p1: 0, races: 0, finT: { KAI: [], MAKO: [], TUNDRA: [] }, gaps: [],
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
        `${name.padEnd(4)} miss KAI ${String(res.miss.KAI).padStart(3)} MAKO ${String(res.miss.MAKO).padStart(3)} TUNDRA ${String(res.miss.TUNDRA).padStart(3)} (Σ${String(totMiss).padStart(3)})  ` +
        `yellow ${String(res.missYellow).padStart(3)}  g3 ${String(res.missG3).padStart(3)}  clean ${res.clean}  ` +
        `P1 ${res.p1}/${res.races}  finT ${NAMES.map((n) => mean(res.finT[n])).join('/')}  gap ${mean(res.gaps)}`
    )
}

const ctl = await import('/tmp/probe14e/sim_ctl.js')
await run('ctl', ctl)
for (const [name, code] of Object.entries(variants)) {
    const m = await variant(`sim_${name}.js`, code)
    await run(name, m)
}