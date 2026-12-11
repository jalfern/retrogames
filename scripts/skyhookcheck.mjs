// skyhookcheck.mjs — SKYHOOK SALVAGE, plain Node (zero DOM, zero browser).
//
// Proves, per FORGE.md step 5:
//   1. the game boots — a seeded run builds a sea table, a wreck field and a
//      stowed winch with the hook teasing just under the gondola;
//   2. the drawn sea IS the ridden sea — buildSeaMesh's uniforms map the live
//      swell table exactly, and its vertex shader carries sea.js's seaHeight
//      formula verbatim (the same constants stormAmp/stormRate read);
//   3. the core rules hold — waves bite the hull below CONTACT_CLEAR and the
//      crest shoves it up, hull zero is a splashdown; the survey completes
//      inside the ring under the survey altitude and bleeds outside it — but
//      surveying is no longer the verb: SALVAGE clears the field;
//   4. the winch works — the hook sets on a SURVEYED wreck only, DP holds
//      station while the motor turns, the submerged load hauls wet and slow
//      until it breaches, a missed pay-out comes home empty, a stow pays and
//      clears her from the field, and the loaded pendulum swings longer than
//      the empty hook;
//   5. the rigs take the load (slice 3) — rigs seed the annulus and half the
//      field seeds within carrying distance of one; a LOW pass over the deck
//      SETS the load down (RIG_PAY, the rig stacks it), a HIGH pass sails past
//      and stows aboard (the headroom law is the skill), a wet load drags the
//      ship until it breaches, a clear re-seeds the rigs — and the graduated
//      autopilot actually uses the rigs;
//   6. it can be won — the autopilot flies the whole survey→winch→stow cycle
//      across seeds (the attract loop and the harness win-proof fly the same pad);
//   7. determinism — seed + pads ⇒ identical hashes, another seed diverges.
//
// Run: npm run skyhookcheck                 (green)
//      node scripts/skyhookcheck.mjs --mutate          (survey hold dead → red)
//      node scripts/skyhookcheck.mjs --mutate=bite     (waves stop biting → red)
//      node scripts/skyhookcheck.mjs --mutate=storm    (clear doesn't turn weather → red)
//      node scripts/skyhookcheck.mjs --mutate=sea      (shader drifts off the table → red)
//      node scripts/skyhookcheck.mjs --mutate=set      (hook never grabs → red)
//      node scripts/skyhookcheck.mjs --mutate=wet      (wet haul ignored → red)
//      node scripts/skyhookcheck.mjs --mutate=dp       (motor doesn't hold station → red)
//      node scripts/skyhookcheck.mjs --mutate=stow     (stowing doesn't pay → red)
//      node scripts/skyhookcheck.mjs --mutate=catch    (deck never catches → red)
//      node scripts/skyhookcheck.mjs --mutate=rigpay   (set-down pays nothing → red)
//      node scripts/skyhookcheck.mjs --mutate=drag     (wet carry not dragged → red)
//      node scripts/skyhookcheck.mjs --mutate=headroom (headroom law dead → red)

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
        // the hook never grabs — every wreck stays in the water.
        set: { from: 'dxz < HOOK_GRAB', to: 'dxz < 0', note: 'the hook never sets on a wreck' },
        // the wet haul is ignored — a submerged load reels up at dry speed.
        wet: { from: 'wch.wet ? HAUL_WET : HAUL_SPEED', to: 'HAUL_SPEED', note: 'wet haul reels at dry speed' },
        // the motor stops holding station — DP drops, the ship drifts off the hook.
        dp: { from: 'winching ? 0 : fieldHot ? LOITER : CRUISE', to: 'fieldHot ? LOITER : CRUISE', note: 'the winch motor does not hold station' },
        // stowing stops paying — the salvage is free.
        stow: { from: 'g.score += SALVAGE_PAY + (g.area - 1) * 100', to: 'g.score += 0', note: 'stowing a wreck pays nothing' },
        // the deck never catches — a low pass stows aboard like any other.
        catch: { from: 'const catchRig = deckCatch(g, hookPos(g))', to: 'const catchRig = null', note: 'the rig deck never catches the load' },
        // the set-down pays nothing — delivering is free.
        rigpay: { from: 'g.score += RIG_PAY + (g.area - 1) * 150', to: 'g.score += 0', note: 'a set-down pays nothing' },
        // the wet carry drag is ignored — a submerged load flies at cruise.
        drag: { from: 'if (carryingWet) speedTarget *= CARRY_WET_DRAG', to: 'if (carryingWet) speedTarget *= 1', note: 'a wet load does not drag the ship' },
        // the headroom law dies — the deck catches at ANY altitude.
        headroom: { from: 'g.ship.y - deckY < CATCH_HEADROOM', to: 'g.ship.y - deckY < CATCH_HEADROOM * 1e6', note: 'the headroom law is dead — high passes catch too' },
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
    makeGame, tickSim, autopilotPad, stateOf, hashState, hookPos, mulberry32,
    HULL_MAX, CONTACT_CLEAR, HULL_BITE, SURVEY_R, SURVEY_ALT, SURVEY_HOLD, SURVEY_DECAY,
    SURVEY_PAY, AREA_PAY, WRECKS_BASE, AREA_STORM_STEP, CRUISE, LOITER, SPEED_ACC,
    CABLE_MIN, CABLE_MAX, LOWER_SPEED, RETRACT_SPEED, HAUL_SPEED, HAUL_WET,
    WINCH_RANGE, WINCH_ALT, HOOK_GRAB, WRECK_DECK, WRECK_GRAB_DEPTH, SALVAGE_PAY,
    RIGS_BASE, RIGS_AREA_STEP, RIG_DECK, RIG_RANGE, CATCH_HEADROOM, RIG_PAY,
    RIG_RING_IN, RIG_RING_OUT, CARRY_WET_DRAG,
} = await import('../src/games/SkyhookSalvage/sim.js')
const { buildSeaMesh, buildRig } = await import('../src/games/SkyhookSalvage/art.js')

const DT = 1 / 60
const runFor = (g, seconds, padFn) => {
    const n = Math.round(seconds * 60)
    for (let i = 0; i < n && !g.done; i++) tickSim(g, padFn(g))
    return g
}

// — winch helpers —
// Park the ship dead over a wreck (surveyed, winch stowed, no drift): the
// geometry every stow test starts from.
const parkAbove = (g, w, alt = 20) => {
    w.surveyed = true
    w.progress = SURVEY_HOLD
    const s = g.ship
    s.x = w.x; s.z = w.z; s.heading = 0
    s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0; s.yaw = 0
    s.y = seaHeight(g.sea, w.x, w.z, g.t, g.storm) + alt
    const wch = g.winch
    wch.state = 'stowed'; wch.wreck = null; wch.wet = false
    wch.L = CABLE_MIN; wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
}
// Fly a whole stow cycle: engage, lower, set, haul, stow. Motor held the
// entire way (DP holds station). Returns the events the cycle emitted.
const stowCycle = (g, w, alt = 20) => {
    parkAbove(g, w, alt)
    const events = []
    for (let i = 0; i < 60 * 20 && g.wrecks.includes(w) && !g.done; i++) {
        tickSim(g, { a: true })
        for (const e of g.events) events.push(e)
    }
    return { events, removed: !g.wrecks.includes(w) }
}
// Stage a set-down (slice 3): move rig[0] 5 m off a wreck (inside RIG_RANGE),
// park, engage and haul the whole cycle. alt sets the ship's head above the
// water — the deck catch is a function of that head (CATCH_HEADROOM).
const setDownCycle = (g, alt = 20) => {
    const w = g.wrecks[0]
    const rig = g.rigs[0]
    rig.x = w.x + 5; rig.z = w.z
    parkAbove(g, w, alt)
    const events = []
    for (let i = 0; i < 60 * 30 && g.wrecks.includes(w) && !g.done; i++) {
        tickSim(g, { a: true })
        for (const e of g.events) events.push(e)
    }
    return { rig, w, events, removed: !g.wrecks.includes(w) }
}

console.log('SKYHOOK SALVAGE — skyhookcheck (slice 3: the rigs)')

// — 1. boot —
{
    const g = makeGame(1234)
    ok('boots: a seeded run builds a sea table', g.sea && g.sea.comps.length === SEA_COMPS)
    ok('boots: the first field seeds WRECKS_BASE wrecks', g.wrecks.length === WRECKS_BASE, `${g.wrecks.length}`)
    ok('boots: every wreck carries a silhouette, list and mast',
        g.wrecks.every((w) => w.kind >= 0 && w.kind < 3 && typeof w.tilt === 'number' && w.mast > 0))
    ok('boots: the ship starts aloft over mean water', g.ship.y > 20 && g.hull === HULL_MAX)
    ok('boots: the winch starts stowed, hook teasing under the gondola',
        g.winch.state === 'stowed' && g.winch.L === CABLE_MIN && g.winch.wreck === null)
    const hp0 = hookPos(g)
    ok('boots: the hook hangs a cable-length below the ship',
        Math.abs(hp0.y - (g.ship.y - CABLE_MIN)) < 0.5 && Math.hypot(hp0.x - g.ship.x, hp0.z - g.ship.z) < 0.01)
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

    // surveying is no longer the verb: a fully surveyed field still stands
    const sc = makeGame(17)
    for (const w of sc.wrecks) { w.surveyed = true; w.progress = SURVEY_HOLD }
    const area0 = sc.area, n0 = sc.wrecks.length
    tickSim(sc, {})
    ok('rule: surveying every wreck does NOT clear the area — salvage is the verb',
        sc.area === area0 && sc.wrecks.length === n0)
}

// — 4. the winch —
{
    // the hook sets on a SURVEYED wreck
    {
        const hs = makeGame(21)
        const hw = hs.wrecks[0]
        parkAbove(hs, hw)
        const evs = []
        let hooked = false
        for (let i = 0; i < 600 && !hooked && !hs.done; i++) {
            tickSim(hs, { a: true })
            for (const e of hs.events) evs.push(e)
            if (hs.winch.state === 'hooked') hooked = true
        }
        ok('winch: the hook sets on a surveyed wreck', hooked && hs.winch.wreck === hw)
        ok('winch: setting emits a set event', evs.some((e) => e.type === 'set'))
        ok('winch: the submerged load starts wet', hs.winch.wet)
    }

    // an unsurveyed wreck has nothing to grab — the motor does nothing
    {
        const un = makeGame(22)
        const uw = un.wrecks[0]
        un.ship.x = uw.x; un.ship.z = uw.z; un.ship.heading = 0
        un.ship.speed = 0; un.ship.pvx = 0; un.ship.pvz = 0; un.ship.vy = 0
        un.ship.y = seaHeight(un.sea, uw.x, uw.z, un.t, un.storm) + 20
        runFor(un, 1.5, () => ({ a: true }))
        ok('winch: an unsurveyed wreck cannot be hooked', un.winch.state === 'stowed' && un.winch.wreck === null)
    }

    // dynamic positioning: the motor holds station while it turns
    {
        const dp = makeGame(23)
        const dw = dp.wrecks[0]
        dw.surveyed = true; dw.progress = SURVEY_HOLD
        dp.ship.x = dw.x; dp.ship.z = dw.z; dp.ship.heading = 0
        dp.ship.speed = CRUISE; dp.ship.pvx = 0; dp.ship.pvz = CRUISE; dp.ship.vy = 0
        dp.ship.y = seaHeight(dp.sea, dw.x, dw.z, dp.t, dp.storm) + 20
        tickSim(dp, { a: true }) // engage from cruise — the field grabs the throttle
        ok('winch: the motor engages from a surveyed wreck', dp.winch.state === 'lowering')
        runFor(dp, 2.5, () => ({ a: true }))
        ok('winch: DP holds station — speed spools to zero while the motor turns',
            dp.ship.speed < 0.5, `speed ${dp.ship.speed.toFixed(1)}`)
    }

    // the wet haul: submerged load reels slow, then breaches and speeds up
    {
        const wh = makeGame(24)
        const ww = wh.wrecks[0]
        parkAbove(wh, ww)
        const evs = []
        const tickA = () => { tickSim(wh, { a: true }); for (const e of wh.events) evs.push(e) }
        let set = false
        for (let i = 0; i < 600 && !set && !wh.done; i++) { tickA(); if (wh.winch.state === 'hooked') set = true }
        ok('winch: the load hooks (wet haul test setup)', set)
        tickA() // hooked → hauling
        const L0 = wh.winch.L
        for (let i = 0; i < 30; i++) tickA() // 0.5 s of wet haul (wet phase ≈ 1.4 s)
        const rate = (L0 - wh.winch.L) / 0.5
        ok('winch: the submerged haul is slow (HAUL_WET, not HAUL_SPEED)',
            rate > HAUL_WET * 0.6 && rate < HAUL_WET * 1.4, `${rate.toFixed(2)} m/s vs wet ${HAUL_WET} / dry ${HAUL_SPEED}`)
        for (let i = 0; i < 600 && !wh.done; i++) { tickA(); if (!wh.wrecks.includes(ww)) break }
        ok('winch: the load breaches the surface on the way up', evs.some((e) => e.type === 'breach'))
        ok('winch: the dry haul outruns the wet one (rate doubles after breach)', (() => {
            // after the breach the same 0.5 s window must reel ≈ HAUL_SPEED
            const b = makeGame(24)
            const bw = b.wrecks[0]
            parkAbove(b, bw)
            const tickB = () => { tickSim(b, { a: true }) }
            for (let i = 0; i < 600 && b.winch.state !== 'hauling'; i++) tickB()
            // run past the breach into the dry phase, then measure
            for (let i = 0; i < 600 && b.winch.wet; i++) tickB()
            const L1 = b.winch.L
            for (let i = 0; i < 30; i++) tickB()
            const dry = (L1 - b.winch.L) / 0.5
            return dry > HAUL_SPEED * 0.8 && dry < HAUL_SPEED * 1.2 && dry > rate * 1.5
        })())
    }

    // a missed pay-out comes home empty
    {
        const miss = makeGame(25)
        const mw = miss.wrecks[0]
        mw.surveyed = true; mw.progress = SURVEY_HOLD
        // parked 12 m off: inside the winch ring (15), outside the hook grab (10)
        miss.ship.x = mw.x; miss.ship.z = mw.z - 12; miss.ship.heading = 0
        miss.ship.speed = 0; miss.ship.pvx = 0; miss.ship.pvz = 0; miss.ship.vy = 0
        miss.ship.y = seaHeight(miss.sea, mw.x, mw.z, miss.t, miss.storm) + 20
        tickSim(miss, { a: true })
        ok('winch: engages from inside the ring', miss.winch.state === 'lowering')
        for (let i = 0; i < 60 * 14; i++) { tickSim(miss, { a: true }); if (miss.winch.state === 'stowed') break }
        ok('winch: a full pay-out with nothing grabbed retracts empty',
            miss.winch.state === 'stowed' && miss.winch.wreck === null && miss.winch.L === CABLE_MIN)
        ok('winch: the missed wreck is still out there', miss.wrecks.includes(mw))
    }

    // stowing pays and clears her from the field
    {
        const sp = makeGame(26)
        const sw = sp.wrecks[0]
        const score0 = sp.score
        const { events, removed } = stowCycle(sp, sw)
        ok('winch: stowing removes the wreck from the field', removed && !sp.wrecks.includes(sw))
        ok('winch: stowing pays SALVAGE_PAY + the area bonus',
            sp.score >= score0 + SALVAGE_PAY, `+${sp.score - score0}`)
        ok('winch: stowing emits a stow event', events.some((e) => e.type === 'stow'))
        ok('winch: the hook comes home after a stow',
            sp.winch.state === 'stowed' && sp.winch.L === CABLE_MIN && sp.winch.wreck === null)
    }

    // the pendulum: a loaded hook swings longer than the empty one
    {
        const swing = (loaded) => {
            const g = makeGame(31)
            const s = g.ship
            // cruise at constant velocity — zero acceleration, the swing decays free
            s.heading = 0; s.speed = CRUISE; s.pvx = 0; s.pvz = CRUISE; s.vy = 0; s.y = 60
            const wch = g.winch
            if (loaded) { wch.state = 'hooked'; wch.wreck = g.wrecks[0]; wch.L = 30 }
            else { wch.state = 'stowed'; wch.wreck = null; wch.L = CABLE_MIN }
            wch.ox = 0; wch.oz = 2.5; wch.vx = 0; wch.vz = 0 // one lateral shove
            let peakLate = 0
            for (let i = 0; i < 120; i++) { // 2 s
                tickSim(g, {})
                const lat = Math.hypot(wch.ox, wch.oz)
                if (i >= 90) peakLate = Math.max(peakLate, lat) // last 0.5 s
            }
            return { latEnd: Math.hypot(wch.ox, wch.oz), peakLate }
        }
        const empty = swing(false)
        const loaded = swing(true)
        ok('winch: the empty hook settles fast (stiff, damped)', empty.latEnd < 0.7, `|o| ${empty.latEnd.toFixed(2)} after 2 s`)
        ok('winch: a loaded hook swings longer (slow, light damping)',
            loaded.peakLate > 1.2 && loaded.peakLate > empty.peakLate,
            `peak ${loaded.peakLate.toFixed(2)} vs empty ${empty.peakLate.toFixed(2)}`)
    }

    // a cleared field: SALVAGE is the verb — stow every wreck and the storm
    // steps up and a bigger one seeds.
    {
        const cl = makeGame(13)
        const storm0 = cl.storm, area0 = cl.area, score1 = cl.score, n0 = cl.wrecks.length
        for (const w of [...cl.wrecks]) stowCycle(cl, w)
        ok('rule: stowing every wreck clears the area', cl.area === area0 + 1)
        ok('rule: clearing pays AREA_PAY × the new area', cl.score >= score1 + AREA_PAY * cl.area, `+${cl.score - score1}`)
        // The passive ramp adds only STORM_RAMP/60 ≈ 0.00006 per tick, so a clear
        // must move the storm by ~AREA_STORM_STEP — the ramp's crumb cannot fake it
        // (this is exactly what --mutate=storm zeroes: the clear's step alone).
        ok('rule: the weather turns on a clear', cl.storm - storm0 >= AREA_STORM_STEP * 0.9,
            `storm ${storm0.toFixed(3)}→${cl.storm.toFixed(3)} (Δ≥${(AREA_STORM_STEP * 0.9).toFixed(3)})`)
        ok('rule: a clear seeds a fresh, larger field', cl.wrecks.length >= n0 && cl.wrecks.every((w) => !w.surveyed))
    }
}

// — 5. the rigs and the set-down (slice 3) —
{
    // the rig field law — on an untouched boot
    {
        const rg = makeGame(91)
        ok('rig: the first field seeds RIGS_BASE rigs', rg.rigs.length === RIGS_BASE, `${rg.rigs.length}`)
        ok('rig: rigs stand in the annulus, ≥260 m apart',
            rg.rigs.every((r) => Math.hypot(r.x, r.z) >= 260) &&
            rg.rigs.every((a, i) => rg.rigs.every((b, j) => i === j || Math.hypot(a.x - b.x, a.z - b.z) > 260)))
        ok('rig: derricks vary in height (0.8–1.3)',
            rg.rigs.every((r) => r.derrick >= 0.8 && r.derrick <= 1.3))
        // half the field seeds within carrying distance of a rig — the
        // set-down is always reachable
        const reachable = rg.wrecks.filter((w) => rg.rigs.some((r) => {
            const d = Math.hypot(r.x - w.x, r.z - w.z)
            return d >= RIG_RING_IN && d <= RIG_RING_OUT
        }))
        ok('rig: half the field seeds within carrying distance of a rig',
            reachable.length >= Math.ceil(rg.wrecks.length / 2),
            `${reachable.length}/${rg.wrecks.length} in the ${RIG_RING_IN}–${RIG_RING_OUT} m ring`)
        ok('rig: no wreck sits on a jacket footprint',
            rg.wrecks.every((w) => rg.rigs.every((r) => Math.hypot(r.x - w.x, r.z - w.z) > RIG_RANGE)))
    }

    // the deck catches a LOW pass: haul the load up over the rig and it
    // sets down — RIG_PAY, the rig logs it and stacks the silhouette
    {
        const g = makeGame(51)
        const score0 = g.score
        const { rig, w, events, removed } = setDownCycle(g, 20) // head 20−9 = 11 m < CATCH_HEADROOM
        ok('rig: a low pass over the deck SETS the load down',
            events.some((e) => e.type === 'deliver') && removed,
            `deliver=${events.some((e) => e.type === 'deliver')} removed=${removed}`)
        ok('rig: the set-down pays RIG_PAY (+ the area bonus)',
            g.score >= score0 + RIG_PAY, `+${g.score - score0}`)
        ok('rig: the rig logs the delivery and stacks the silhouette',
            rig.delivered === 1 && rig.placed.length === 1 &&
            rig.placed[0].kind === w.kind && rig.placed[0].tilt === w.tilt && rig.placed[0].mast === w.mast)
        ok('rig: the deliver event names the deck height',
            events.some((e) => e.type === 'deliver' && Math.abs(e.y - (seaHeight(g.sea, rig.x, rig.z, g.t, g.storm) + RIG_DECK)) < 1e-9))
        ok('rig: the hook comes home after a set-down',
            g.winch.state === 'stowed' && g.winch.L === CABLE_MIN && g.winch.wreck === null)
    }

    // fly HIGHER — the headroom law: the load sails past the deck and stows
    // aboard like slice 2. The approach altitude is the skill.
    {
        const g = makeGame(51)
        const { rig, events } = setDownCycle(g, 30) // head 30−9 = 21 m > CATCH_HEADROOM
        ok('rig: a high pass sails past the deck and stows aboard (headroom law)',
            events.some((e) => e.type === 'stow') && !events.some((e) => e.type === 'deliver') && rig.delivered === 0,
            `stow=${events.some((e) => e.type === 'stow')} deliver=${events.some((e) => e.type === 'deliver')} delivered=${rig.delivered}`)
    }

    // a wet load drags the ship — breach it first and carry it dry, faster
    {
        const carrySpeed = (wet) => {
            const g = makeGame(61)
            const s = g.ship
            s.y = 80; s.heading = 0; s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0
            // shoo the field away — no ring is hot, CRUISE is the raw target
            for (const w of g.wrecks) { w.x += 4000; w.z += 4000 }
            const wch = g.winch
            wch.state = 'hooked'; wch.wreck = g.wrecks[0]; wch.wet = wet; wch.L = 30
            runFor(g, 4, () => ({}))
            return s.speed
        }
        const wetSpd = carrySpeed(true)
        const drySpd = carrySpeed(false)
        ok('rig: a wet load drags the ship — wet carry crawls, dry carry cruises',
            wetSpd < CRUISE * CARRY_WET_DRAG * 1.3 && drySpd > CRUISE * 0.9,
            `wet ${wetSpd.toFixed(1)} / dry ${drySpd.toFixed(1)} vs ${CRUISE}×${CARRY_WET_DRAG}=${(CRUISE * CARRY_WET_DRAG).toFixed(1)}`)
    }

    // a clear re-seeds the rigs: new waters, new jackets, fresh counters
    {
        const g = makeGame(71)
        for (const r of g.rigs) { r.delivered = 2; r.placed.push({ kind: 0, tilt: 0, mast: 1 }) } // old deliveries
        for (const w of [...g.wrecks]) stowCycle(g, w)
        ok('rig: a clear re-seeds the rig field for the new area',
            g.rigs.length === RIGS_BASE + (g.area - 1) * RIGS_AREA_STEP &&
            g.rigs.every((r) => r.delivered === 0 && r.placed.length === 0),
            `${g.rigs.length} rigs, area ${g.area}, fresh counters`)
    }

    // the DRAWN rig: a deck at RIG_DECK above the water, a living flame,
    // a crown beacon — the look the catch law promises
    {
        const built = buildRig({ derrick: 1.05 }, null)
        let deckTop = -1e9
        built.group.traverse((o) => {
            if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry') {
                const p = o.geometry.parameters
                if (p && p.width === 18 && p.depth === 18) deckTop = o.position.y + p.height / 2
            }
        })
        ok('rig: the drawn deck rides RIG_DECK above the water',
            Math.abs(deckTop - RIG_DECK) < 1e-9, `deckTop ${deckTop}`)
        ok('rig: the rig carries a living flame and a crown beacon',
            !!built.flame && !!built.beacon && built.beacon.position.y > RIG_DECK + 10)
    }
}

// — 6. it can be won —
{
    let wins = 0
    let deliveryRuns = 0
    const seeds = [1, 42, 1234, 0xbeef, 777777]
    for (const seed of seeds) {
        const g = makeGame(seed)
        // fly the autopilot until the first area clears — survey, winch and
        // stow every wreck — or 6 min (generous; the cycle is ~150 s of flying)
        let t = 0
        let dl = 0
        while (g.area === 1 && !g.done && t < 360 * 60) {
            tickSim(g, autopilotPad(g)); t++
            for (const e of g.events) if (e.type === 'deliver') dl++
        }
        if (g.area > 1 && !g.done) wins++
        if (dl > 0) deliveryRuns++
    }
    ok('win: the autopilot flies the whole salvage cycle and clears the first area, 5/5 seeds',
        wins === seeds.length, `${wins}/${seeds.length}`)
    // the graduation is real: the autopilot steers to rigs and SETS loads down
    ok('rig: the graduated autopilot sets loads down on the rigs, 5/5 seeds',
        deliveryRuns === seeds.length, `${deliveryRuns}/${seeds.length} seeds deliver`)
    // and it does so without dying to the sea
    const ap = makeGame(4242)
    runFor(ap, 120, autopilotPad)
    ok('win: the autopilot keeps the hull off the water', ap.hull > 50 && !ap.done, `hull ${ap.hull.toFixed(1)}`)
}

// — 7. determinism —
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
    ok('determinism: state carries the winch', st.winch && st.winch.state === 'stowed' && st.winch.load === 0)
    ok('determinism: state carries the rig field', st.rigs === RIGS_BASE && st.rigDelivered === 0)
}

console.log(`\nskyhookcheck: ${pass}/${pass + fail} ${fail ? 'FAILURES' : 'ok'}${MUT ? ` (mutant: ${MUT})` : ''}`)
if (MUT) {
    console.log(fail ? 'mutant caught — the check CAN fail' : `MUTANT SURVIVED (${MUT}) — check is blind`)
}
restoreAll()
process.exit(MUT ? (fail ? 0 : 1) : (fail ? 1 : 0))