// A long race for the parity gate, on the pad lane the goldens use: the web
// planner (and, with --fuzz, scripted overrides) drives the web sim through
// whole tournaments. Writes a retrogames-rec/v1 recording and the web's
// per-tick trace; `ssx-trace race <rec> <trace>` replays it in Swift and
// compares every field of every tick.
//   node scripts/race.mjs <out-prefix> [--mode m] [--seed n] [--rider n] [--fuzz n] [--ticks n]
import { writeFileSync } from 'node:fs'
import { stateHash } from '../../../src/games/SSX/sim.js'
import { createRecorder } from '../../../src/utils/recording.js'
import { flattenState } from '../../../scripts/lib/trace.mjs'
import { ssxAdapter, ssxPad } from '../../../scripts/lib/ssxtrace.mjs'
import { makeDriver } from './drive.mjs'

const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf(k); return i > 0 ? argv[i + 1] : d }
const out = argv[0]
const mode = opt('--mode', 'race'), seed = Number(opt('--seed', 0)), rider = Number(opt('--rider', 0))
const ticks = Number(opt('--ticks', 30000)), fuzz = Number(opt('--fuzz', 0))
const rules = { mode, rider }
const ctx = ssxAdapter.create(seed, 1, { rules })
const g = ctx.g
const next = makeDriver(g, { fuzz })
const rec = createRecorder({ gameId: 'ssx', method: 'stick', seed, players: 1, build: 'unknown', hashEvery: 30, rules, sources: [{ kind: 'cpu' }] })
// streaming retrogames-trace/v1 rows: fields indexed as first seen, consts {},
// a pair per change (an explicit null when a path vanishes) — the full per-tick
// maps for a 13k-tick tournament x 3k fields would not fit in memory.
const fields = [], fidx = new Map(), prev = new Map(), rows = []
function pushTick(flat) {
    const row = []
    for (const [k, v] of Object.entries(flat)) {
        let i = fidx.get(k)
        if (i === undefined) { i = fields.length; fields.push(k); fidx.set(k, i) }
        const e = JSON.stringify(v)
        if (prev.get(k) !== e) { row.push(i, v); prev.set(k, e) }
    }
    for (const [k, e] of prev) if (!(k in flat) && e !== 'null') { row.push(fidx.get(k), null); prev.set(k, 'null') }
    rows.push(row)
}
const seen = {}
let n = 0, over = 0
for (let t = 1; t <= ticks && over < 20; t++) {
    const pad = ssxPad(next())
    ssxAdapter.stepAll(ctx, [pad])
    for (const e of ctx.ev) { const k = e.type + (e.what ? ':' + e.what : ''); seen[k] = (seen[k] || 0) + 1 }
    const h = stateHash(g)
    rec.addTick([pad], [{ x: pad.x || 0, y: 0 }], h)
    pushTick({ ...flattenState(g, ssxAdapter.excludes), hash: h })
    n = t
    if (g.end) over++
}
const file = rec.finish(stateHash(g))
writeFileSync(out + '.json', JSON.stringify(file) + '\n')
writeFileSync(out + '.trace.json', JSON.stringify({ format: 'retrogames-trace/v1', game: 'ssx', rec: 'race.json', build: 'unknown', seed, players: 1, ticks: n, excludes: ssxAdapter.excludes, quant: 1000, fields, consts: {}, rows }) + '\n')
console.log(`race ${mode} seed ${seed} rider ${rider}${fuzz ? ' fuzz ' + fuzz : ''}: ${n} ticks, end ${g.end}, ${Object.entries(seen).map(([k, v]) => `${k} ${v}`).join(', ')}`)
