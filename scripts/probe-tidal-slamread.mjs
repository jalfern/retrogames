/**
 * probe-tidal-slamread.mjs — rung 29 measurement (#6168 chain): what is the
 * send splash read blind to?
 *
 * Rung 27 made the sea announce sends (SEND_TICKS=6 census boundary, the slap
 * and the 26-fleck sheet). Rung 28 gave chatter its own quiet receipt (the
 * settle knot). What neither touched: WITHIN the send class every touchdown
 * reads the SAME — 26 flecks, jolt 1 — whether the hull met the water at a
 * soft 12° arc or flat out of the sky. The sim already captures how hard
 * (c.absorb = clamp(-vy/6) at touchdown, kept for its own voom); the read
 * never looks at it.
 *
 * This probe answers, over autoPad races (sim.js direct, no browser):
 *   1. span      — the absorb distribution on SEND landings: how much real
 *                  variance the read is collapsing to one sheet.
 *   2. saturation— how many sends pin the 6 m/s clamp (absorb == 1): the hard
 *                  ceiling of the disease, and where the cure's top end lives.
 *   3. mapping   — the rung-29 cure mapped through: slam = 0.35 + 0.65*absorb,
 *                  sheet = round(14 + 16*slam), jolt = 0.55 + 0.5*slam. Does
 *                  the cured read spread the sheet across the span, and does
 *                  its ceiling stay under the trick reads (sheet 12+26*absorb,
 *                  jolt 0.95+0.4*absorb) so plain never out-reads a trick?
 *   4. chatter   — the absorb distribution on CHATTER landings: does the quiet
 *                  9-fleck sheet stay strictly above every plain-send read?
 *                  (chatter absorb ≈ 0 → slam floor keeps sheet ≥ 20 > 9.)
 *
 * No law changes here, no seed values pinned: distributions print, the census
 * leg in tidaldrive.mjs pins only the structural bounds (read varies, monotone
 * in impact, never below the chatter sheet).
 *
 * Usage: node scripts/probe-tidal-slamread.mjs [--json <path>]
 */
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'

const CENSUS_SEED = 11 // the tidaldrive census seed
const ANAT_SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const DT = 1 / 60
const SEND_TICKS = Math.round(0.1 / DT) // the census boundary — index.jsx rung 27
const RACE_TICKS = 240 * 60

// The rung-29 cure, mirrored from index.jsx (single source of truth stays there;
// this mirror exists only to print what the cure would do with each absorb).
const slamOf = (absorb) => 0.35 + 0.65 * Math.min(1, Math.max(0, absorb))
const sheetOf = (slam) => Math.round(14 + 16 * slam)
const joltOf = (slam) => 0.55 + 0.5 * slam
const CHATTER_SHEET = 9 // the hoisted quiet sheet (rung 29 census field)

const run = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const landings = []
    const airTicks = gs.crafts.map(() => 0)
    const wasAir = gs.crafts.map(() => false)
    let tick = 0
    while (tick < RACE_TICKS && !gs.crafts.every((c) => c.finished)) {
        const pad = autoPad(gs)
        step(gs, pad)
        tick++
        gs.crafts.forEach((c, i) => {
            if (c.airborne) airTicks[i] += 1
            if (!c.airborne && wasAir[i]) {
                const nAir = airTicks[i]
                airTicks[i] = 0
                landings.push({
                    hull: i, tick, nAir, send: nAir >= SEND_TICKS,
                    absorb: c.absorb ?? 0, speed: c.speed, exitQ: c.exitQ,
                })
            }
            wasAir[i] = c.airborne
        })
    }
    return { landings, seconds: tick * DT }
}

const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN }
const f3 = (v) => Number.isFinite(v) ? v.toFixed(3) : '—'
const pct = (n, d) => d ? (n / d * 100).toFixed(1) + '%' : '—'

const report = (tag, L) => {
    if (!L.length) { console.log(`  ${tag}: none`); return null }
    const absorbs = L.map((l) => l.absorb)
    const slams = absorbs.map(slamOf)
    const sheets = slams.map(sheetOf)
    const jolts = slams.map(joltOf)
    const rec = {
        n: L.length,
        absorb: { p10: q(absorbs, 0.1), med: q(absorbs, 0.5), p90: q(absorbs, 0.9), max: q(absorbs, 1) },
        saturated: pct(absorbs.filter((a) => a >= 1).length, absorbs.length),
        curedSheet: { min: Math.min(...sheets), med: q(sheets, 0.5), max: Math.max(...sheets) },
        curedJolt: { min: Math.min(...jolts), med: q(jolts, 0.5), max: Math.max(...jolts) },
    }
    console.log(`  ${tag}: n=${rec.n}  absorb p10 ${f3(rec.absorb.p10)} med ${f3(rec.absorb.med)} p90 ${f3(rec.absorb.p90)} max ${f3(rec.absorb.max)}  saturated ${rec.saturated}`)
    console.log(`        cured sheet ${rec.curedSheet.min}..${rec.curedSheet.max} (med ${rec.curedSheet.med})  jolt ${f3(rec.curedJolt.min)}..${f3(rec.curedJolt.max)} (med ${f3(rec.curedJolt.med)})`)
    return rec
}

const out = {}
for (const [tag, seeds] of [['census', [CENSUS_SEED]], ['anat', ANAT_SEEDS]]) {
    for (const bay of BAYS) {
        const all = []
        for (const s of seeds) all.push(...run(s, bay).landings)
        const chat = all.filter((l) => !l.send)
        const send = all.filter((l) => l.send)
        console.log(`\n${tag} ${bay}: ${all.length} landings (${chat.length} chatter / ${send.length} send)`)
        out[`${tag}-${bay}`] = {
            chatter: report('chatter', chat),
            send: report('send', send),
        }
        // The envelope the census leg pins structurally:
        if (out[`${tag}-${bay}`].send) {
            const s = out[`${tag}-${bay}`].send
            console.log(`        envelope: chatter sheet ${CHATTER_SHEET} < plain-send floor ${s.curedSheet.min} ≤ med ${s.curedSheet.med} ≤ ceiling ${s.curedSheet.max} < trick floor`)
        }
    }
}

const jsonPath = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null
if (jsonPath) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(jsonPath, JSON.stringify(out, null, 2))
    console.log(`\nwrote ${jsonPath}`)
}