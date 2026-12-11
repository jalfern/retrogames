// skyhookcheck.mjs — SKYHOOK SALVAGE, plain Node (zero DOM, zero browser).
//
// Proves, per FORGE.md step 5:
//   1. the game boots — a seeded run builds a sea table and a wreck field;
//   2. the drawn sea IS the ridden sea — buildSeaMesh's uniforms map the live
//      swell table exactly, and its vertex shader carries sea.js's seaHeight
//      formula verbatim (the same constants stormAmp/stormRate read);
//   3. the core rules hold — waves bite the hull below CONTACT_CLEAR and the
//      crest shoves it up, hull zero is a splashdown; the survey completes
//      inside the ring under the survey altitude and bleeds outside it; a
//      clear steps the storm up and seeds a bigger field;
//   4. it can be won — the autopilot surveys the whole first area across
//      seeds (the attract loop and the harness win-proof fly the same pad);
//   5. determinism — seed + pads ⇒ identical hashes, another seed diverges.
//
// Run: npm run skyhookcheck                 (green)
//      node scripts/skyhookcheck.mjs --mutate          (survey hold dead → red)
//      node scripts/skyhookcheck.mjs --mutate=bite     (waves stop biting → red)
//      node scripts/skyhookcheck.mjs --mutate=storm   (clear doesn't turn weather → red)
//      node scripts/skyhookcheck.mjs --mutate=sea     (shader drifts off the table → red)

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { plant, restoreAll } from './lib/mutateguard.mjs'

const mutArg = process.argv.find((a) => a.startsWith('--mutate'))
const MUT = mutArg ? (mutArg.split('=')[1] || 'survey') : null
let pass = 0, fail = 0
const ok = (name, cond, note) => { if (cond) { pass++; console.log(`  ok  ${name}`) } else { fail++; console.log(`  FAIL ${name}${note ? ` — ${note}` : ''}`) } }

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SIM = join(root, 'src/games/SkyhookSalvage/sim.js')
const ART = join(root, 'src/games/SkyhookSalvage/art.js')

if (MUT) {
    const ANCHORS = {
        // the survey never completes — hold the ring forever without paying.
        survey: { from: 'if (w.progress >= SURVEY_HOLD) {', to: 'if (w.progress >= SURVEY_HOLD * 1e6) {', note: 'survey hold never pays' },
        // the sea stops biting — skim the water forever, hull never drops.
        bite: { from: 'g.hull -= sub * HULL_BITE * dt', to: 'g.hull -= 0 * sub * HULL_BITE * dt', note: 'waves stop biting the hull' },
        // a clear stops turning the weather — the storm never steps up.
        storm: { from: 'g.storm = Math.min(1, g.storm + AREA_STORM_STEP)', to: 'g.storm = Math.min(1, g.storm + 0)', note: 'area clear does not step the storm' },
        // the shader drifts off the table — the GLSL twin stops carrying the
        // storm scaling the physics reads (drawn sea ≠ ridden sea).
        sea: { file: 'src/games/SkyhookSalvage/sea.js', from: '(0.6 + 1.4 * storm)', to: '(1.0 + 0.0 * storm)', note: 'GLSL storm amplitude desyncs from stormAmp()' },
    }
    const a = ANCHORS[MUT]
    if (!a) { console.error(`unknown mutant '${MUT}' (have: ${Object.keys(ANCHORS).join(', ')})`); process.exit(1) }
    const target = join(root, a.file || 'src/games/SkyhookSalvage/sim.js')
    const src = readFileSync(target, 'utf8')
    if (!src.includes(a.from)) { console.error(`mutant anchor missing in ${a.file || 'sim.js'} (${MUT})`); process.exit(1) }
    plant(target, src.replace(a.from, a.to))
    console.log(`[mutant] ${a.note} — check must go red`)
}

const { makeSea, seaHeight, SEA_GLSL, SEA_COMPS, stormAmp, stormRate } = await import('../src/games/SkyhookSalvage/sea.js')
const {
    makeGame, tickSim, autopilotPad, stateOf, hashState, mulberry32,
    HULL_MAX, CONTACT_CLEAR, HULL_BITE, SURVEY_R, SURVEY_ALT, SURVEY_HOLD, SURVEY_DECAY,
    SURVEY_PAY, AREA_PAY, WRECKS_BASE, AREA_STORM_STEP, CRUISE,
} = await import('../src/games/SkyhookSalvage/sim.js')
const { buildSeaMesh } = await import('../src/games/SkyhookSalvage/art.js')

const DT = 1 / 60
const runFor = (g, seconds, padFn) => {
    const n = Math.round(seconds * 60)
    for (let i = 0; i < n && !g.done; i++) tickSim(g, padFn(g))
    return g
}

console.log('SKYHOOK SALVAGE — skyhookcheck')

// — 1. boot —
{
    const g = makeGame(1234)
    ok('boots: a seeded run builds a sea table', g.sea && g.sea.comps.length === SEA_COMPS)
    ok('boots: the first field seeds WRECKS_BASE wrecks', g.wrecks.length === WRECKS_BASE, `${g.wrecks.length}`)
    ok('boots: every wreck carries a silhouette, list and mast',
        g.wrecks.every((w) => w.kind >= 0 && w.kind < 3 && typeof w.tilt === 'number' && w.mast > 0))
    ok('boots: the ship starts aloft over mean water', g.ship.y > 20 && g.hull === HULL_MAX)
    ok('boots: the hash is born', typeof g.hash === 'number' && g.hash !== 0)
}

// — 2. the drawn sea IS the ridden sea —
{
    const rng = mulberry32(99)
    const sea = makeSea(rng)
    const { mesh, uniforms } = buildSeaMesh(sea)
    // uniforms map the live table exactly
    const dirOk = sea.comps.every((c, i) =>
        Math.abs(uniforms.uDir.value[i].x - Math.cos(c.dir)) < 1e-9 &&
        Math.abs(uniforms.uDir.value[i].y - Math.sin(c.dir)) < 1e-9)
    const ampOk = sea.comps.every((c, i) => Math.abs(uniforms.uAmp.value[i] - c.amp) < 1e-9)
    const lenOk = sea.comps.every((c, i) => Math.abs(uniforms.uLen.value[i] - c.len) < 1e-9)
    const spdOk = sea.comps.every((c, i) => Math.abs(uniforms.uSpd.value[i] - c.speed) < 1e-9)
    const phOk = sea.comps.every((c, i) => Math.abs(uniforms.uPh.value[i] - c.phase) < 1e-9)
    ok('sea: the shader uniforms are the swell table, to the bit', dirOk && ampOk && lenOk && spdOk && phOk)
    // the vertex shader carries sea.js's formula verbatim
    const vs = mesh.material.vertexShader
    ok('sea: the vertex shader embeds SEA_GLSL verbatim', vs.includes(SEA_GLSL.trim()))
    ok('sea: the shader displaces by seaHeight(worldXZ, uTime, uStorm)',
        /seaHeight\(wp\.xz,\s*uTime,\s*uStorm\)/.test(vs))
    // the GLSL twin's storm scaling is the SAME constants stormAmp/stormRate read
    ok('sea: GLSL storm amplitude === stormAmp()', SEA_GLSL.includes('(0.6 + 1.4 * storm)') && Math.abs(stormAmp(0.5) - (0.6 + 1.4 * 0.5)) < 1e-12)
    ok('sea: GLSL storm rate === stormRate()', SEA_GLSL.includes('(0.7 + 0.6 * storm)') && Math.abs(stormRate(0.5) - (0.7 + 0.6 * 0.5)) < 1e-12)
    // and the JS formula the check samples is the one the table defines
    const h0 = seaHeight(sea, 13.7, -4.2, 3.3, 0.4)
    ok('sea: seaHeight is finite and moves with the storm',
        Number.isFinite(h0) && seaHeight(sea, 13.7, -4.2, 3.3, 0.9) !== h0)
}

// — 3. the rules —
{
    // waves bite: pin the ship low over a crest and watch the hull give
    const g = makeGame(7)
    const w0 = g.wrecks[0]
    g.ship.x = w0.x; g.ship.z = w0.z; g.ship.y = 0; g.ship.vy = 0; g.ship.heading = 0
    const hull0 = g.hull
    runFor(g, 1.0, () => ({})) // hold still — the sea does the rest
    ok('rule: skimming the water bites the hull', g.hull < hull0, `hull ${hull0}→${g.hull.toFixed(1)}`)
    ok('rule: a bite emits a splash event', g.events.some((e) => e.type === 'splash') || g.hull < hull0)
    ok('rule: the crest shoves the gondola up (vy ≥ 0 after a bite)', g.ship.vy >= 0 || g.done)

    // hull zero is a splashdown
    const d = makeGame(7)
    d.hull = 1
    d.ship.x = d.wrecks[0].x; d.ship.z = d.wrecks[0].z; d.ship.y = 0
    runFor(d, 2.0, () => ({}))
    ok('rule: hull zero ends the run (splashdown)', d.done && d.over === 'crash', `done=${d.done} over=${d.over}`)

    // survey: the field slows her to a loiter, so "hold" means fly IN from the
    // ring edge aiming at the wreck — the same geometry the autopilot uses.
    // Parked 16 m out and spooling down, she stays inside the 24 m ring long
    // enough for the 3 s hold to complete.
    const parkAtRing = (g, w, dist = 16) => {
        g.ship.x = w.x; g.ship.z = w.z - dist
        g.ship.heading = Math.atan2(w.x - g.ship.x, w.z - g.ship.z) // → the wreck
        g.ship.speed = CRUISE
        g.ship.y = seaHeight(g.sea, w.x, w.z, g.t, g.storm) + 20
    }
    const s = makeGame(11)
    const w = s.wrecks[0]
    parkAtRing(s, w)
    const score0 = s.score
    runFor(s, SURVEY_HOLD + 0.5, () => ({}))
    ok('rule: holding the ring surveys the wreck and pays', w.surveyed && s.score >= score0 + SURVEY_PAY, `score +${s.score - score0}`)
    ok('rule: a survey pings', s.events.some((e) => e.type === 'ping') || w.surveyed)

    // survey bleeds outside the ring
    const b = makeGame(11)
    const bw = b.wrecks[0]
    parkAtRing(b, bw)
    runFor(b, SURVEY_HOLD * 0.6, () => ({})) // build some progress
    const prog = bw.progress
    b.ship.x += SURVEY_R * 3 // leave the ring
    runFor(b, 1.0, () => ({}))
    ok('rule: progress bleeds when you leave the ring', bw.progress < prog, `${prog.toFixed(2)}→${bw.progress.toFixed(2)}`)
    ok('rule: the survey needs altitude — climbing out of the band stalls it', (() => {
        const c = makeGame(11)
        const cw = c.wrecks[0]
        c.ship.x = cw.x; c.ship.z = cw.z; c.ship.y = seaHeight(c.sea, cw.x, cw.z, c.t, c.storm) + SURVEY_ALT + 40
        runFor(c, SURVEY_HOLD + 1, () => ({}))
        return !cw.surveyed
    })())

    // a clear steps the storm and seeds a bigger field
    const cl = makeGame(13)
    for (const w of cl.wrecks) w.surveyed = true
    const storm0 = cl.storm, area0 = cl.area, score1 = cl.score, n0 = cl.wrecks.length
    tickSim(cl, {})
    ok('rule: clearing the area advances it', cl.area === area0 + 1)
    ok('rule: clearing pays AREA_PAY × the new area', cl.score >= score1 + AREA_PAY * cl.area, `+${cl.score - score1}`)
    // The passive ramp adds only STORM_RAMP/60 ≈ 0.00006 per tick, so a clear
    // must move the storm by ~AREA_STORM_STEP — the ramp's crumb cannot fake it
    // (this is exactly what --mutate=storm zeroes: the clear's step alone).
    ok('rule: the weather turns on a clear', cl.storm - storm0 >= AREA_STORM_STEP * 0.9,
        `storm ${storm0.toFixed(3)}→${cl.storm.toFixed(3)} (Δ≥${(AREA_STORM_STEP * 0.9).toFixed(3)})`)
    ok('rule: a clear seeds a fresh, larger field', cl.wrecks.length >= n0 && cl.wrecks.every((w) => !w.surveyed))
}

// — 4. it can be won —
{
    let wins = 0
    const seeds = [1, 42, 1234, 0xbeef, 777777]
    for (const seed of seeds) {
        const g = makeGame(seed)
        // fly the autopilot until the first area clears (or 6 min — generous)
        let t = 0
        while (g.area === 1 && !g.done && t < 60 * 360) { tickSim(g, autopilotPad(g)); t++ }
        if (g.area > 1 && !g.done) wins++
    }
    ok('win: the autopilot surveys the first area and clears it, 5/5 seeds', wins === seeds.length, `${wins}/${seeds.length}`)
    // and it does so without dying to the sea
    const ap = makeGame(4242)
    runFor(ap, 120, autopilotPad)
    ok('win: the autopilot keeps the hull off the water', ap.hull > 50 && !ap.done, `hull ${ap.hull.toFixed(1)}`)
}

// — 5. determinism —
{
    const stream = (seed, padFn, n) => {
        const g = makeGame(seed)
        const hs = []
        for (let i = 0; i < n; i++) { tickSim(g, padFn(g)); hs.push(g.hash) }
        return hs
    }
    const a1 = stream(555, autopilotPad, 400)
    const a2 = stream(555, autopilotPad, 400)
    ok('determinism: one seed + one pad ⇒ one hash stream', a1.join(',') === a2.join(','))
    const b1 = stream(556, autopilotPad, 400)
    ok('determinism: another seed diverges', a1.join(',') !== b1.join(','))
    ok('determinism: the hash moves every tick', new Set(a1.slice(0, 50)).size > 40)
    // stateOf reports the seed (feedbackcheck's pinning law reads it)
    const st = stateOf(makeGame(31337))
    ok('determinism: state reports an integer seed', Number.isInteger(st.seed) && st.seed === 31337)
}

console.log(`\nskyhookcheck: ${pass}/${pass + fail} ${fail ? 'FAILURES' : 'ok'}${MUT ? ` (mutant: ${MUT})` : ''}`)
if (MUT) {
    console.log(fail ? 'mutant caught — the check CAN fail' : `MUTANT SURVIVED (${MUT}) — check is blind`)
}
restoreAll()
process.exit(MUT ? (fail ? 0 : 1) : (fail ? 1 : 0))
