// #4583 shared-ground instrument — which ground can EVERY driven line answer?
//
// Physics says a letter pays only when a line rolls near it grounded (sim.js
// bank: hypot < 1.5 && |y − yL| < 2.2). A station move is only honest if it
// sits on ground every loop rides — this probe measures that, for variants of
// park.js, before any lease re-hang ships.
//
// Stage B (slice 79) used it to kill the rim premise: v5 never touches the
// backside strip, v3 bottoms at z ≈ −4.8 above it, flats split per loop — so
// FOOT re-hung the drain's OWN crossings instead.
//
// Stage C (slice 80) asked the K↔GAP question: home K had to come OFF the
// exact GAP_LIP point and ride the lip LINE (row z = GAP_LIP.z) beside its
// anchor. The probe table answered: x +0.5 keeps every pin byte-safe
// (v0 19530/t1035 · v3 33594/t2894 · v6 18970/t1238 · v4/v5 wins), moves the
// home K stamp 261→262, and leaves the saddle heading −0.0281 untouched.
// The law now lives in grindcheck slice-60/80; this script is what you run
// BEFORE any station move to check ground truth first.
// Print-only: writes nothing, mutates nothing. Exit 0 always; the TABLES answer.
//
// Usage: node scripts/grindsites.mjs [--quiet]

import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { botPad, makeBot } from '../src/games/GrindCity/planner.js'
import { makeSearchBot, searchPad } from '../src/games/GrindCity/search.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const PARK = fileURLToPath(new URL('../src/games/GrindCity/park.js', import.meta.url))
const parkRaw = readFileSync(PARK, 'utf8')

// seed sets that every existing law walks (ride61, v3-pin, v6-pin)
const V0_SEEDS = [7, 1, 5, 3, 42, 2, 33594, 19530]
const V3_SEEDS = [7, 5, 33594]
const V6_SEEDS = [5, 7, 11, 23, 42]

const variant = (name, edits) => {
    let src = parkRaw
    for (const [from, to] of edits) {
        if (!src.includes(from)) throw new Error(`${name}: anchor not found: ${from.slice(0, 60)}`)
        src = src.replace(from, to)
    }
    return { name, src }
}

// Ride helpers -------------------------------------------------------------

async function loadPark(src) {
    if (src === parkRaw) {
        const m = await import('../src/games/GrindCity/park.js')
        return m
    }
    return import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))
}
async function loadSim(src) {
    if (src === parkRaw) return { makeGame, step, stateOf }
    const simRaw = readFileSync(fileURLToPath(new URL('../src/games/GrindCity/sim.js', import.meta.url)), 'utf8')
    // #6193 part 2: the generic re-root (#6208's pattern) — the hard-coded
    // (park, levels) pair silently misses whatever sim.js imports next (#6191:
    // slice 198's puddles.js). The mutated park stays inline as a data-URL;
    // every other relative './X.js' re-roots to the real file. sim.js imports
    // exactly those two today, so this is behavior-identical now.
    const GC = new URL('../src/games/GrindCity/', import.meta.url).href
    const rerooted = simRaw
        .replace(/from '\.\/park\.js'/g, `from 'data:text/javascript;base64,${Buffer.from(src).toString('base64')}'`)
        .replace(/from '\.\/([\w-]+\.js)'/g, (_m, f) => `from '${GC}${f}'`)
    return import('data:text/javascript;base64,' + Buffer.from(rerooted).toString('base64'))
}

// drive one line; returns bank ticks (first bank per key), win tick, score,
// plus grounded-path stats for strip/flats ground.
function ride(sim, park, seed, kind) {
    const s = sim.makeGame(seed, 'run'); s.phase = 'play'
    const searcher = kind === 'v3'
    const bot = searcher ? makeSearchBot() : makeBot(kind === 'v0' ? 0 : +kind.slice(1))
    const ticks = {}, order = []
    let t = 0, bail = false
    while (t < 7200 && !s.done) {
        s.events.splice(0, s.events.length)
        sim.step(s, searcher ? searchPad(s, bot) : botPad(sim.stateOf(s), bot))
        t++
        for (const e of s.events) if (typeof e === 'string' && e.startsWith('bail')) bail = true
        s.events.splice(0, s.events.length)
        for (const l of park.lettersAt(s.seed)) if (s.letters[l.k] && !(l.k in ticks)) { ticks[l.k] = t; order.push(l.k) }
    }
    return { won: !!s.won, bail, t, score: s.score, order: order.join(''), ticks }
}

// path of grounded positions (for siting candidates on the shared centerline)
function path(sim, park, seed, kind) {
    const s = sim.makeGame(seed, 'run'); s.phase = 'play'
    const searcher = kind === 'v3'
    const bot = searcher ? makeSearchBot() : makeBot(kind === 'v0' ? 0 : +kind.slice(1))
    const rows = []
    let t = 0
    while (t < 7200 && !s.done) {
        sim.step(s, searcher ? searchPad(s, bot) : botPad(sim.stateOf(s), bot))
        const st = sim.stateOf(s); t++
        rows.push({ t, x: +st.x.toFixed(2), z: +st.z.toFixed(2), y: +st.y.toFixed(2), air: st.air, spd: +st.speed.toFixed(2) })
    }
    return rows
}

// full witness ride incl. live heading per bank tick + arc crossings around the
// K plate (the WORDS66/67 formulas) — the numbers a re-hung K row needs.
function ride6667(sim, park, seed) {
    const s = sim.makeGame(seed, 'run'); s.phase = 'play'
    const b = makeBot(0)
    const rows = []
    const bankT = {}
    let t = 0
    while (t < 7200 && !s.done) {
        sim.step(s, botPad(sim.stateOf(s), b))
        rows.push({ t, x: s.x, z: s.z, h: s.heading })
        for (const l of park.lettersAt(seed)) if (s.letters[l.k] && !(l.k in bankT)) bankT[l.k] = { t, h: s.heading }
        t++
    }
    const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
    const li = seed % 3
    const kRow = bankT.K
    const Y = wrap(Math.PI / 2 - kRow.h)
    const C = park.SESSIONS[li].s[1]
    const ARC_D = park.ARC_D
    const tv = { x: Math.sin(Y), z: Math.cos(Y) }
    const win = rows.filter((r) => r.t >= kRow.t - 40 && r.t <= kRow.t + 40)
    const arcRow = ARC_D.map((d) => {
        let best = null
        for (const r of win) {
            const flow = (r.x - C.x) * tv.x + (r.z - C.z) * tv.z
            const gap = Math.abs(flow - d)
            if (!best || gap < best.gap) best = { gap, h: r.h }
        }
        return wrap(Math.PI / 2 - (best.gap <= 0.15 ? best.h : win[win.length - 1].h))
    })
    return { seed, tEnd: t, score: s.score, won: !!s.won, kTick: kRow.t, yawK: Y, arcK: arcRow.map((v) => +v.toFixed(4)) }
}

// ---------------------------------------------------------------------------

const quiet = process.argv.includes('--quiet')
const say = (...a) => { if (!quiet) console.log(...a) }

// Phase 0: where do the lines actually touch the ground the stage cares about?
say('== phase 0 — shared-ground inventory (baseline park) ==')
const baseSim = { makeGame, step, stateOf }
const basePark = await loadPark(parkRaw)
for (const [label, pred] of [
    ['strip x<=-45 grounded', (r) => r.x <= -45 && !r.air],
    ['flats -24<x<-4 z±2.6 grounded spd>2', (r) => r.x > -24 && r.x < -4 && r.z > -2.6 && r.z < 2.6 && !r.air && r.spd > 2],
    ['lip-row z 3.2±0.3 grounded', (r) => r.z > 2.9 && r.z < 3.5 && !r.air],
]) {
    for (const kind of ['v0', 'v3', 'v4', 'v5', 'v6']) {
        const rows = path(baseSim, basePark, 7, kind).filter(pred)
        if (!rows.length) { say(`${kind.padEnd(3)} ${label}: NONE`); continue }
        const ticks = rows.map((r) => r.t)
        say(`${kind.padEnd(3)} ${label}: ${rows.length}t t${ticks[0]}..t${ticks[ticks.length - 1]} x ${Math.min(...rows.map((r) => r.x))}..${Math.max(...rows.map((r) => r.x))} z ${Math.min(...rows.map((r) => r.z))}..${Math.max(...rows.map((r) => r.z))}`)
    }
}

// Phase 1: home-K candidates on the lip LINE (row z = GAP_LIP.z), measured
// against the SHIPPED seat (x +0.5) — offset 0 is the forbidden anchor point
// (slice-80 law says never), the rest bracket what a future re-seat could use.
say('\n== phase 1 — K↔GAP line-swap candidates (all pins + saddle) ==')
const HOME_K = "{ k: 'K', x: GAP_LIP.x + 0.5, z: GAP_LIP.z, y: parkHeight(GAP_LIP.x + 0.5, GAP_LIP.z) + 1.0 },"
const variants = [
    { name: 'baseline', edits: [] },
    ...[0, 0.25, 0.75, 1.0, -0.5, -1.0].map((off) => variant(`kline${off >= 0 ? 'E' : 'W'}${Math.abs(off)}`, [
        [HOME_K, `{ k: 'K', x: GAP_LIP.x + ${off}, z: GAP_LIP.z, y: parkHeight(GAP_LIP.x + ${off}, GAP_LIP.z) + 1.0 },`],
    ])),
]

for (const vr of variants) {
    const src = vr.src ?? parkRaw
    const sim = await loadSim(src)
    const park = await loadPark(src)
    const out = { name: vr.name }
    out.v0 = V0_SEEDS.map((sd) => { const r = ride(sim, park, sd, 'v0'); return `${sd}:${r.score}/t${r.t}${r.won ? '' : '!W'}${r.bail ? '!B' : ''}/${r.order}@K${r.ticks.K}` })
    out.v3 = V3_SEEDS.map((sd) => { const r = ride(sim, park, sd, 'v3'); return `${sd}:${r.score}/t${r.t}${r.won ? '' : '!W'}${r.bail ? '!B' : ''}/${r.order}@K${r.ticks.K}` })
    out.v6 = V6_SEEDS.map((sd) => { const r = ride(sim, park, sd, 'v6'); return `${sd}:${r.score}/t${r.t}${r.won ? '' : '!W'}${r.bail ? '!B' : ''}/${r.order}@K${r.ticks.K}` })
    out.v45 = [4, 5].map((k) => [7, 5].map((sd) => { const r = ride(sim, park, sd, 'v' + k); return `v${k}@${sd}:${r.score}/t${r.t}${r.won ? '' : '!W'}${r.bail ? '!B' : ''}/${r.order}@K${r.ticks.K}` }))
    out.sad = [19530, 3, 33594].map((sd) => { const r = ride6667(sim, park, sd); return `${sd}@K${r.kTick} yaw${r.yawK.toFixed(4)} arc[${r.arcK.join(',')}]` })
    console.log(JSON.stringify(out, null, 1))
}
