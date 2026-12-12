// probe14b.mjs — the CONTROL for probe14's bump signal (rung-13 pattern:
// run the control in the same harness as the candidates).
// Three laws, same seeds/bays/heads:
//   A) HEAD      — sim.js as shipped (BUMP_EPS 0.05, SINK .015, TOLL .005, PUSH .5)
//   B) NOPAY     — BUMP_EPS 999: contact only pushes, never pays (is the grind decisive?)
//   C) NOPUSH    — BUMP_PUSH 0: contact pays but never shoves (is the shove decisive?)
// Compares per-hull finishT and the finishing order per race.
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const src = readFileSync(new URL('../src/games/TidalRush/sim.js', import.meta.url), 'utf8')
mkdirSync('/tmp/probe14b', { recursive: true })
const variants = {
    HEAD: src,
    NOPAY: src.replace('export const BUMP_EPS = 0.05', 'export const BUMP_EPS = 999'),
    NOPUSH: src.replace('export const BUMP_PUSH = 0.5', 'export const BUMP_PUSH = 0'),
}
for (const [k, v] of Object.entries(variants)) {
    if (v === src && k !== 'HEAD') throw new Error(`${k} replacement failed`)
    writeFileSync(`/tmp/probe14b/sim-${k}.js`, v)
}
// the variants import water.js etc. relatively — check what sim.js imports
const imports = [...src.matchAll(/from '\.\/(\w+\.js)'/g)].map((m) => m[1])
console.log('sim.js relative imports:', imports.join(', '))
for (const f of imports) {
    execSync(`cp src/games/TidalRush/${f} /tmp/probe14b/${f}`)
}

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']

async function runAll(variant) {
    const mod = await import(`/tmp/probe14b/sim-${variant}.js`)
    const { makeGame, step, autoPad } = mod
    const out = []
    for (const seed of SEEDS) for (const bay of BAYS) {
        const gs = makeGame(seed, bay)
        let tick = 0
        const MAX = 240 * 60
        while (tick < MAX && !gs.crafts.every((c) => c.finished)) { step(gs, autoPad(gs)); tick++ }
        out.push({
            seed, bay,
            hulls: gs.crafts.map((c) => ({ id: c.id, name: c.name, finished: c.finished, finishT: c.finishT, score: c.score, lap: c.lap })),
        })
    }
    return out
}

const runs = {}
for (const v of Object.keys(variants)) runs[v] = await runAll(v)

console.log('\nrace         HEAD finishT (order)          | NOPAY delta            | NOPUSH delta')
for (let i = 0; i < runs.HEAD.length; i++) {
    const h = runs.HEAD[i], p = runs.NOPAY[i], u = runs.NOPUSH[i]
    const fmt = (r) => r.hulls.map((x) => x.finished ? x.finishT.toFixed(1) : `DNF(l${x.lap})`).join(' ')
    const dT = (a, b) => a.hulls.map((x, j) => {
        const y = b.hulls[j]
        if (!x.finished || !y.finished) return x.finished === y.finished ? '·' : 'FIN!'
        return (y.finishT - x.finishT >= 0 ? '+' : '') + (y.finishT - x.finishT).toFixed(1)
    }).join(' ')
    console.log(`${String(h.seed).padEnd(7)}${h.bay.padEnd(7)} ${fmt(h).padEnd(26)} | ${dT(h, p).padEnd(21)} | ${dT(h, u)}`)
}

// score deltas too (contact slows hulls → finish times; scores bank tricks/gates)
console.log('\nscore deltas HEAD→NOPAY per hull (seed bay: KAI/MAKO/TUNDRA):')
for (let i = 0; i < runs.HEAD.length; i++) {
    const h = runs.HEAD[i], p = runs.NOPAY[i]
    const d = h.hulls.map((x, j) => p.hulls[j].score - x.score)
    if (d.some((x) => x !== 0)) console.log(`${String(h.seed).padEnd(7)}${h.bay.padEnd(7)} ${d.map((x) => (x >= 0 ? '+' : '') + x).join(' ')}`)
}