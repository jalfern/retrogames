#!/usr/bin/env node
// tidalcapture — TIDAL RUSH barrel-roll capture: touch vs keys (#6792 item 2).
//
// Item 2: "Measure the capture rate on touch vs keys; if the gap is real, widen
// the air-steer capture (game-side, sim law untouched) rather than asking for
// bigger throws." The sim law (|steer| > 0.7 airborne accumulates rollSpin at
// BARREL_RATE, pay at >= 2pi - 0.8) is frozen; this script measures the input
// chain and the sim end-to-end, then — once src/games/TidalRush/capture.js
// exists — asserts the game-side shaping closes the gap.
//
// Sections:
//   A. chain math — straight/diagonal throw px -> |steer| through the REAL
//      modules (stickVec, radialDeadZone), not re-derived numbers
//   B. Monte-Carlo capture fraction over the reachable 56 px disc
//   C. sim end-to-end — autoPad baseline, pad takeover on airborne, per
//      profile: lock ticks, flights, barrel payouts (raw pass; shaped pass
//      when capture.js exists)
//   D. capture-curve assertions on shapeAirSteer (post-fix gate)
//
// Pre-fix behavior: sections A-C print the baseline gap, D is skipped with a
// red note, exit 0. Post-fix: D must pass or the script exits 1.

import { stickVec, STICK_TRAVEL } from '../src/components/virtualDir.js'
import { radialDeadZone } from '../src/utils/padState.js'
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'

const DT = 1 / 60
const LOCK = 0.7            // sim law: |c.steer| > 0.7 airborne -> rollSpin
const WIRE = 0.5            // net.js toWire: |steer| >= 0.5 quantizes to +-1
const PAY_TICKS = Math.ceil((Math.PI * 2 - 0.8) / 10 / DT) // 0.548 s of lock -> 33 ticks

let failures = 0
const ok = (cond, label) => {
    console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${label}`)
    if (!cond) failures++
}

// The real chain: thumb offset -> stickVec -> radialDeadZone -> steer leg.
function analogSteer(dx, dy) {
    const s = stickVec(dx, dy)
    if (!s.engaged) return 0
    return radialDeadZone(s.x, s.y).x
}

// ---------------------------------------------------------------- A. chain math
console.log('A. input chain: throw px -> |steer| (stickVec + radialDeadZone)')
console.log(`   travel ${STICK_TRAVEL} px, dead ${14} px, radial dead zone 0.12; lock > ${LOCK}, wire >= ${WIRE}`)
console.log('   straight throws:')
for (const px of [56, 50, 45, 42, 41.25, 41, 40, 36, 30, 20, 16.6, 14]) {
    const s = Math.abs(analogSteer(px, 0))
    console.log(`     ${String(px).padStart(6)} px  |steer| = ${s.toFixed(4)}  ${s > LOCK ? 'LOCK' : s >= WIRE ? 'wire-only' : 'analog'}`)
}
console.log('   diagonal throws at the rim (56 px) — angle off-axis:')
for (const ang of [0, 15, 30, 45, 50, 55, 60]) {
    const rad = (ang * Math.PI) / 180
    const s = Math.abs(analogSteer(STICK_TRAVEL * Math.cos(rad), -STICK_TRAVEL * Math.sin(rad)))
    console.log(`     ${String(ang).padStart(3)}°     |steer| = ${s.toFixed(4)}  ${s > LOCK ? 'LOCK' : s >= WIRE ? 'wire-only' : 'analog'}`)
}
// The padcheck leg-6 repro: (36, -40) px diagonal, the exact held-throws case.
const repro = Math.abs(analogSteer(36, -40))
console.log(`   padcheck repro throw (36, -40) px -> |steer| = ${repro.toFixed(4)} (below old ${LOCK} lock)`)

// ------------------------------------------------------- B. Monte-Carlo capture
console.log('\nB. capture fraction over the reachable disc (N = 20000)')
const N = 20000
let locked = 0, wired = 0
for (let i = 0; i < N; i++) {
    // uniform over the disc: r = 56*sqrt(u), theta uniform
    const r = STICK_TRAVEL * Math.sqrt(Math.random())
    const th = Math.random() * Math.PI * 2
    const s = Math.abs(analogSteer(r * Math.cos(th), r * Math.sin(th)))
    if (s > LOCK) locked++
    if (s >= WIRE) wired++
}
console.log(`   uniform disc:  lock ${(100 * locked / N).toFixed(1)}%   wire ${100 * wired / N}%`)
let locked45 = 0
for (let i = 0; i < N; i++) {
    const th = Math.random() * Math.PI * 2
    const s = Math.abs(analogSteer(45 * Math.cos(th), 45 * Math.sin(th)))
    if (s > LOCK) locked45++
}
console.log(`   deliberate 45 px ring: lock ${(100 * locked45 / N).toFixed(1)}%`)
console.log(`   keyboard:              lock 100.0% (digital +-1, every tick)`)

// ------------------------------------------------------------- C. sim end-to-end
const SEEDS = [7, 42, 123, 2026]
const PROFILES = [
    { name: 'keys +1 (digital)', steer: () => 1 },
    { name: 'keys -1 (digital)', steer: () => -1 },
    { name: 'touch straight 56 px (rim)', steer: () => analogSteer(56, 0) },
    { name: 'touch straight 45 px', steer: () => analogSteer(45, 0) },
    { name: 'touch straight 42 px', steer: () => analogSteer(42, 0) },
    { name: 'touch straight 41.25 px (bare over)', steer: () => analogSteer(41.25, 0) },
    { name: 'touch straight 41 px (bare under)', steer: () => analogSteer(41, 0) },
    { name: 'touch straight 36 px', steer: () => analogSteer(36, 0) },
    { name: 'touch straight 30 px', steer: () => analogSteer(30, 0) },
    { name: 'touch diag 45deg @ 45 px (repro)', steer: () => analogSteer(45 * Math.cos(Math.PI / 4), -45 * Math.sin(Math.PI / 4)) },
]

// Load the shaping module when it exists (post-fix); pre-fix it is null.
let shapeAirSteer = null
try {
    ({ shapeAirSteer } = await import('../src/games/TidalRush/capture.js'))
} catch { /* pre-fix baseline */ }

function runProfile(seed, profile, shaped) {
    const gs = makeGame(seed, 'sunny')
    const c = gs.crafts[0]
    let wasAir = false, curLock = 0
    let flights = 0, airTicks = 0, lockTicks = 0, barrels = 0, payable = 0, lockFlightMax = 0
    const flightLocks = []
    for (let t = 0; t < 60 * 60 && !gs.done; t++) {
        const base = autoPad(gs)
        let pad = base
        if (c.airborne) {
            // Takeover: keep autoPad's throttle/line, fix the steer, isolate
            // the barrel (a/brake off). At the launch tick autoPad computed
            // with airborne === false, so a was already false — clean handoff.
            let steer = profile.steer()
            if (shaped) steer = shapeAirSteer(steer, true)
            pad = { ...base, steer, a: false, b: false, brake: false }
        }
        step(gs, pad)
        if (gs.events.some((e) => e.type === 'barrel' && e.id === 0)) barrels++
        if (c.airborne) {
            airTicks++
            if (!wasAir) { flights++; wasAir = true; curLock = 0 }
            if (Math.abs(c.steer) > LOCK) { lockTicks++; curLock++ }
        } else if (wasAir) {
            wasAir = false
            flightLocks.push(curLock)
            lockFlightMax = Math.max(lockFlightMax, curLock)
            if (curLock >= PAY_TICKS) payable++
        }
    }
    const lockSeconds = flightLocks.reduce((a, b) => a + b, 0) * DT
    return { flights, airTicks, lockTicks, lockSeconds, barrels, payable, lockFlightMax }
}

console.log('\nC. sim end-to-end (4 sunny seeds x 60 s, autoPad baseline + airborne takeover)')
const results = { raw: [], shaped: [] }
for (const pass of shapeAirSteer ? ['raw', 'shaped'] : ['raw']) {
    for (const profile of PROFILES) {
        const agg = { flights: 0, airTicks: 0, lockTicks: 0, lockSeconds: 0, barrels: 0, payable: 0 }
        for (const seed of SEEDS) {
            const r = runProfile(seed, profile, pass === 'shaped')
            agg.flights += r.flights; agg.airTicks += r.airTicks
            agg.lockTicks += r.lockTicks; agg.lockSeconds += r.lockSeconds
            agg.barrels += r.barrels; agg.payable += r.payable
        }
        results[pass].push({ name: profile.name, ...agg })
    }
}
const fmt = (r) =>
    `   ${r.name.padEnd(32)} flights ${String(r.flights).padStart(3)}  air ${(r.airTicks * DT).toFixed(1).padStart(5)} s  ` +
    `lock ${(r.lockSeconds).toFixed(2).padStart(5)} s (${(100 * r.lockTicks / Math.max(1, r.airTicks)).toFixed(1).padStart(5)}%)  ` +
    `barrels ${r.barrels}  payable ${r.payable}`
console.log('   RAW (today):')
results.raw.forEach((r) => console.log(fmt(r)))
if (shapeAirSteer) {
    console.log('   SHAPED (capture.js airborne floor):')
    results.shaped.forEach((r) => console.log(fmt(r)))
}

// ------------------------------------------------------- D. capture-curve gate
console.log('\nD. capture-curve assertions')
if (!shapeAirSteer) {
    console.log('  RED baseline (pre-fix): the gap above is real — touch analog')
    console.log('  loses barrel capture keys get for free. src/games/TidalRush/')
    console.log('  capture.js does not exist yet; shaped pass skipped. Exit 0.')
    process.exit(0)
}
ok(shapeAirSteer(1, true) === 1 && shapeAirSteer(-1, true) === -1, 'keys +-1 pass through untouched')
ok(shapeAirSteer(0.8, true) === 0.8, 'already-strong push (0.8) untouched')
ok(shapeAirSteer(0.1, true) === 0.1, 'graze (< 0.2) stays raw')
ok(shapeAirSteer(0, true) === 0, 'center stays raw')
ok(Math.abs(shapeAirSteer(0.594, true)) >= LOCK, '36 px push (0.594) now captures the barrel')
ok(Math.abs(shapeAirSteer(analogSteer(36, 0), true)) > LOCK, 'the 36 px straight profile reaches keys-equivalent capture')
ok(Math.abs(shapeAirSteer(analogSteer(36, -40), true)) > LOCK, 'the padcheck repro throw (36, -40) now captures')
ok(shapeAirSteer(0.594, false) === 0.594, 'water (airborne=false) stays raw — shaping is air-only')
ok(shapeAirSteer(-0.594, true) === -0.75 || shapeAirSteer(-0.594, true) <= -LOCK, 'negative pushes shape symmetrically')
// keys raw vs shaped must be bit-identical (shaping is a no-op on +-1)
const kRaw = runProfile(7, PROFILES[0], false)
const kShaped = runProfile(7, PROFILES[0], true)
ok(kRaw.lockTicks === kShaped.lockTicks && kRaw.barrels === kShaped.barrels, 'keys profile: raw === shaped (no regression on digital input)')

console.log(failures === 0 ? '\ntidalcapture: GREEN' : `\ntidalcapture: RED (${failures} failures)`)
process.exit(failures === 0 ? 0 : 1)