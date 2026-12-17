// gcwearcheck — #8339: the wear slate rides the MESH grid, not the plaza's.
// Pure Node (wear.js + park.js are pure modules): proves the slate is the
// mesh's own grid — (NX+1)·(N+1) with x running −MESH_RANGE..MESH_EAST, the
// span #8161 grew east — so wearComposite's per-vertex walk never reads an
// undefined alpha (the #8339 shape: every district vertex read undefined,
// wearWeight turned it NaN, and the shipped live palette rendered the whole
// district black under a bright sky), that the district finally paints what
// it rides (a grind line east of the seam wears the vertices under it and
// nothing else), that the plaza's laws are byte-identical (deck-thin line,
// saturation, wipe, the (N+1) row stride), that the composite stays inside
// its two endpoints at every weight, and that the dissolve window reaches
// EXACTLY zero for district cells too. The slate ends where the mesh ends:
// a stamp past MESH_EAST paints nothing.
// Run: npm run gcwearcheck
//   node scripts/gcwearcheck.mjs --mutate <name>  runs one mutant: the law
//   rows must turn RED on the mutated source (child exits 0 when caught).
//     slateplaza — the slate back to the plaza's (N+1)² (#8339 itself)
//     clampwest  — stamp's east clamp back to N (district stamps dropped)
//     stridecols — the row stride swapped for the column count (decode lies)
import { MESH_EAST, MESH_RANGE, MESH_STEP } from '../src/games/GrindCity/park.js'
import * as REAL from '../src/games/GrindCity/wear.js'
import { readFileSync } from 'node:fs'

const SELF_URL = new URL(import.meta.url)
const mi = process.argv.indexOf('--mutate')
// bare --mutate (the #601 nightly form) runs the roster in fresh children —
// each mutant must turn the law rows RED; the child exits 0 when it does.
const MUT = mi === -1 ? null : (process.argv[mi + 1] && !process.argv[mi + 1].startsWith('--') ? process.argv[mi + 1] : 'ROSTER')

const MUTANTS = {
    slateplaza: [
        'alpha: new Float32Array(WEAR_COLS * WEAR_ROWS), ghost: new Float32Array(WEAR_COLS * WEAR_ROWS)',
        'alpha: new Float32Array((N + 1) * (N + 1)), ghost: new Float32Array((N + 1) * (N + 1))',
    ],
    clampwest: [
        'const i1 = Math.min(NX, Math.ceil((x + r + MESH_RANGE) / MESH_STEP))',
        'const i1 = Math.min(N, Math.ceil((x + r + MESH_RANGE) / MESH_STEP))',
    ],
    stridecols: [
        'const k = i * (N + 1) + j',
        'const k = i * WEAR_COLS + j',
    ],
}

let W = REAL
let fails = 0
if (MUT === 'ROSTER') {
    const { spawnSync } = await import('node:child_process')
    const names = Object.keys(MUTANTS)
    let caught = 0
    for (const name of names) {
        const r = spawnSync(process.execPath, [process.argv[1], '--mutate', name], { stdio: 'ignore' })
        if (r.status === 0) caught++
    }
    console.log(`\ngcwearcheck roster: ${caught}/${names.length} mutants CAUGHT${caught === names.length ? '' : ' — check is toothless'}`)
    process.exit(caught === names.length ? 0 : 1)
}
if (MUT) {
    const pair = MUTANTS[MUT]
    if (!pair) { console.log(`unknown mutant ${MUT}`); process.exit(2) }
    const src = readFileSync(new URL('../src/games/GrindCity/wear.js', import.meta.url), 'utf8')
    if (!src.includes(pair[0])) { console.log(`mutant ${MUT}: anchor missing — the law moved, re-pin it`); process.exit(2) }
    const mutated = src.replace(pair[0], pair[1])
        .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
    W = await import('data:text/javascript;base64,' + Buffer.from(mutated).toString('base64'))
}

const ok = (name, cond) => {
    if (!cond) fails++
    console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`)
}

const NX = Math.ceil((MESH_EAST + MESH_RANGE) / MESH_STEP)
const NZ = Math.ceil((MESH_RANGE * 2) / MESH_STEP)
const V = W.WEAR_COLS * W.WEAR_ROWS          // mesh vertices, the palette's count
const at = (x, z) => Math.round((x + MESH_RANGE) / MESH_STEP) * W.WEAR_ROWS + Math.round((z + MESH_RANGE) / MESH_STEP)

// ── the grid law ───────────────────────────────────────────────────────────
ok('#8339 grid law — the slate IS the mesh grid: WEAR_COLS = NX+1 (x −MESH_RANGE..MESH_EAST), WEAR_ROWS = NZ+1, and both planes carry (NX+1)·(N+1) cells',
    W.WEAR_COLS === NX + 1 && W.WEAR_ROWS === NZ + 1
    && W.makeWear().alpha.length === (NX + 1) * (NZ + 1)
    && W.makeWear().ghost.length === (NX + 1) * (NZ + 1))

// ── the alignment law: #8339 itself ────────────────────────────────────────
// A mesh-length palette over a plaza-length slate is the bug: the composite
// walks V vertices and reads alpha[v] — undefined past the plaza, NaN through
// wearWeight, black through the shader. Finite everywhere, exact on zero.
{
    const out = new Float32Array(V * 3), worn = new Float32Array(V * 3), run = new Float32Array(V * 3)
    for (let v = 0; v < V; v++) { worn[v * 3] = 0.2 + (v % 7) * 0.01; worn[v * 3 + 1] = 0.3; worn[v * 3 + 2] = 0.4; run[v * 3] = 0.6; run[v * 3 + 1] = 0.1; run[v * 3 + 2] = 0.5 }
    const w = W.makeWear()
    W.wearComposite(out, worn, run, w.alpha, w.ghost)
    let finite = true, exact = true
    for (let c = 0; c < out.length; c++) {
        if (!Number.isFinite(out[c])) finite = false
        if (out[c] !== worn[c]) exact = false
    }
    ok('#8339 alignment law — the composite over the mesh-length palette is finite at EVERY vertex and byte-exact on the worn bake at zero weight (the old plaza-length slate read undefined past x=52 and NaN-ed the district black)',
        finite && exact)
}

// ── the east paint law: painted == ridden, one grid east ───────────────────
{
    const out = new Float32Array(V * 3), worn = new Float32Array(V * 3), run = new Float32Array(V * 3)
    for (let v = 0; v < V; v++) {
        const x = -MESH_RANGE + Math.floor(v / W.WEAR_ROWS) * MESH_STEP
        const z = -MESH_RANGE + (v % W.WEAR_ROWS) * MESH_STEP
        worn[v * 3] = 0.5 + (x % 3) * 0.01; worn[v * 3 + 1] = 0.5; worn[v * 3 + 2] = 0.5
        run[v * 3] = 0.2; run[v * 3 + 1] = 0.2; run[v * 3 + 2] = 0.2
    }
    const w = W.makeWear()
    let first = true
    for (let x = 60; x <= 100; x += 0.4) {
        W.wearFromEvents(w, first ? ['grind:start'] : [], { x, z: 0, grind: true, manual: false })
        first = false
    }
    W.wearFromEvents(w, ['grind:end'], { x: 100, z: 0, grind: false, manual: false })
    W.wearComposite(out, worn, run, w.alpha, w.ghost)
    const under = at(80, 0), off = at(80, 2.4), west = at(0, 0)
    let finite = true
    for (let c = 0; c < out.length; c++) if (!Number.isFinite(out[c])) finite = false
    ok('#8339 east paint law — a grind line at x 60..100 z 0 wears the district vertices under it and nothing else (2.4 m off stays the bake, the plaza stays untouched), finite everywhere: the district paints what it rides',
        finite && w.alpha[under] > 0 && w.alpha[off] === 0 && w.alpha[west] === 0
        && out[under * 3] !== worn[under * 3])
}

// ── the endpoint + span law ────────────────────────────────────────────────
{
    const out = new Float32Array(V * 3), worn = new Float32Array(V * 3), run = new Float32Array(V * 3)
    const alpha = new Float32Array(V), ghost = new Float32Array(V)
    const EAST0 = Math.floor(NX / 2) * W.WEAR_ROWS
    for (let v = 0; v < V; v++) {
        worn[v * 3] = 0.7; worn[v * 3 + 1] = 0.6; worn[v * 3 + 2] = 0.5
        run[v * 3] = 0.1; run[v * 3 + 1] = 0.4; run[v * 3 + 2] = 0.2
        // three weights, three laws: zero west (exact on the worn bake),
        // mid across the middle (the span law), saturated east (the run bake —
        // worn + (run − worn) · 1 lands on run within one ulp, the lerp's own
        // float honesty)
        if (v >= EAST0) alpha[v] = W.WEAR_SAT
        else if (v >= EAST0 / 2) { alpha[v] = (v % 5) / 4; ghost[v] = (v % 3) / 16 }
    }
    W.wearComposite(out, worn, run, alpha, ghost)
    let span = true, satEast = true, zeroWest = true
    for (let v = 0; v < V; v++) {
        for (let k = 0; k < 3; k++) {
            const o = out[v * 3 + k], lo = Math.min(worn[v * 3 + k], run[v * 3 + k]), hi = Math.max(worn[v * 3 + k], run[v * 3 + k])
            if (!Number.isFinite(o) || o < lo - 1e-9 || o > hi + 1e-9) span = false
            if (v >= EAST0 && Math.abs(o - run[v * 3 + k]) > 1e-9) satEast = false
            if (v < EAST0 / 2 && o !== worn[v * 3 + k]) zeroWest = false
        }
    }
    ok('#8339 endpoint law — zero weight lands EXACTLY on the worn bake, a saturated slate lands on the run bake east of the seam (within the lerp\'s own ulp), and every weight stays inside the two endpoints (the lerp can never leave their span)',
        span && satEast && zeroWest)
}

// ── the dissolve law, east ─────────────────────────────────────────────────
{
    const w = W.makeWear()
    W.wearFromEvents(w, ['grind:start'], { x: 90, z: -20, grind: true, manual: false })
    for (let x = 90; x <= 100; x += 0.4) W.wearFromEvents(w, [], { x, z: -20, grind: true, manual: false })
    const before = w.alpha[at(95, -20)]
    W.wearReset(w)
    const ghosted = w.ghost[at(95, -20)]
    ok('#8339 reset law east — the wipe moves the district\'s alpha to ghost and zeroes it at once', before > 0 && ghosted === before && w.alpha.every(a => a === 0) && w.fading)
    let steps = 0
    while (w.fading && steps < 400) { W.wearFade(w, W.WEAR_FADE_S / 60); steps++ }
    ok('#8339 window law east — every district cell lands at EXACTLY zero inside the pinned WEAR_FADE_S window (the grain tilts the rate, never the window)',
        !w.fading && steps <= 61 && w.ghost.every(g => g === 0))
}

// ── the mesh-edge law ──────────────────────────────────────────────────────
{
    const w = W.makeWear()
    W.wearFromEvents(w, ['grind:start'], { x: MESH_EAST - 0.1, z: 10, grind: true, manual: false })
    const edge = w.alpha[at(MESH_EAST - 0.1, 10)] > 0
    const w2 = W.makeWear()
    W.wearFromEvents(w2, ['grind:start'], { x: MESH_EAST + 20, z: 10, grind: true, manual: false })
    ok('#8339 edge law — the slate ends where the mesh ends: a stamp on the district\'s own edge paints, a stamp 20 m past MESH_EAST paints nothing (the ground is not there to remember)',
        edge && w2.alpha.every(a => a === 0))
}

// ── the plaza byte law: the stride and the laws the plaza pinned ───────────
{
    const w = W.makeWear()
    for (let k = 0; k <= 10; k++) W.wearFromEvents(w, k === 0 ? ['grind:start'] : [], { x: k * 0.4, z: 0, grind: true, manual: false })
    W.wearFromEvents(w, ['grind:end'], { x: 4, z: 0, grind: false, manual: false })
    ok('#3941 s170 plaza law unchanged — deck-thin band at the (N+1) row stride: under the line yes, 2.4 m off no, 8 m either end no (the slate grew east; the plaza\'s bytes did not move)',
        w.alpha[at(0, 0)] > 0 && w.alpha[at(4, 0)] > 0
        && w.alpha[at(0, 2.4)] === 0 && w.alpha[at(0, -2.4)] === 0
        && w.alpha[at(-8, 0)] === 0 && w.alpha[at(8, 0)] === 0)
}

if (MUT) {
    console.log(`\nmutant ${MUT}: ${fails ? `CAUGHT (${fails} rows red)` : 'SURVIVES — check is toothless'}`)
    process.exit(fails ? 0 : 1)
}
console.log(`\ngcwearcheck: ${fails ? `RED — ${fails} FAILED` : 'ALL GREEN'}`)
process.exit(fails ? 1 : 0)