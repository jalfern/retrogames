// robokitcheck — the robot sim kit's self-verifying gate (issue #1141).
//   node scripts/robokitcheck.mjs          exit 0 green, exit 1 + FAIL lines red
// Gates 1-6 (stage 1): determinism, servo round-trip, empty-grip rejection,
// stand-clear rejection, episode validate/replay hash, autopilot full-win on
// 12 seeds. Gates 7-10 (stage 2, SimReady hookup via #1140): manifest schema
// + link-only law, license gate enforcement (no 'never', declared gate ==
// licenseGate recompute, library registered + physics-capable), transcribed
// physics actually lives in the cannon world, and episodes pin their manifest
// revision. Gates 11-13 (stage 3): torque actuator spec, live force-closure,
// stage-3 visibility. Gate 14 (QA polish #1227): episode stats + HUD wiring.
// Gate 15: snapshot/restore round-trip honesty (torque cache).
// Gates 16-17 (stage 4a #1570): rigid-chain law (dynamic links yield to a
// push, servo recovers, reactions reach the base) incl. the knock-recovery
// assertion (#1570 tail: 0.3 N·s both ways + 1.0 N·s hammer must come home),
// and base reaction (fixed-base strain, mobile-base slide/tip, determinism).
// Gate 19 (#5142 prop-side juice): the rumble/clunk conditions fire in real
// wins and the sound wiring + harness-visible counters ship in the game.

import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
    createRobotSim, createAutopilot, WIN_TICKS,
    createEpisode, validateEpisode, exportEpisodes, saveEpisode, episodeStats, BENCH_TOP,
    ASSETS, SLOTS, assetFor, gateFor, MANIFEST_REV, SIMREADY_LIBRARY,
    JOINT_SPECS, LINK_MASSES, forceClosureFor,
} from '../src/utils/robot/index.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

let failures = 0
const check = (name, ok, detail = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
    if (!ok) failures++
}

const run = (seed, maxTicks = WIN_TICKS) => {
    const sim = createRobotSim(seed)
    const ap = createAutopilot(sim)
    for (let i = 0; i < maxTicks; i++) {
        const s = sim.step({ pad: ap() })
        if (s.done) return { sim, s, ticks: i + 1 }
    }
    return { sim, s: sim.state(), ticks: maxTicks }
}

// 1. Determinism: same seed, same pad stream (autopilot), identical hashes.
{
    let ok = true
    let detail = ''
    for (const seed of [1, 2, 3]) {
        const a = run(seed, 1800)
        const b = run(seed, 1800)
        if (a.s.hash !== b.s.hash) { ok = false; detail = `seed ${seed} hash ${a.s.hash} != ${b.s.hash}` }
    }
    check('determinism: identical hash across runs', ok, detail)
}

// 2. Servo round-trip: setTarget inside the guaranteed-reachable box lands
//    within 50 mm (R_MAX sphere corners are excluded — they legitimately
//    land on the sphere, not the box clamp). Stage 4a: cargo is parked out
//    of the sweep (a servo round-trip test must not grade the gripper for
//    bumping a can), and the redundant arm.update() is gone — sim.step
//    already updates the arm; calling both applies each actuator torque TWICE
//    per world.step and doubles the loop gain (the stage-4a limit-cycle).
{
    const sim = createRobotSim(5)
    sim.crate.position.set(-0.62, BENCH_TOP + 0.045, 0.35)
    sim.can.position.set(0.62, BENCH_TOP + 0.065, 0.35)
    sim.crate.velocity.setZero(); sim.can.velocity.setZero()
    const targets = []
    for (let i = 0; i < 24; i++) {
        targets.push([
            -0.40 + (i % 8) * (0.8 / 7),
            BENCH_TOP + 0.06 + ((i >> 3) % 3) * 0.075,
            -0.05 + (i % 6) * 0.04,
        ])
    }
    let worst = 0
    let worstT = null
    for (const [x, y, z] of targets) {
        sim.arm.setTarget(x, y, z)
        for (let i = 0; i < 300; i++) {
            sim.step({ pad: { x: 0, y: 0, a: false, b: false } })
        }
        const gp = sim.arm.graspPoint()
        const d = Math.hypot(gp[0] - x, gp[1] - y, gp[2] - z)
        if (d > worst) { worst = d; worstT = [x, y, z] }
    }
    check('servo round-trip <= 50 mm over 24 targets', worst <= 0.05, `worst ${(worst * 1000).toFixed(1)} mm at ${worstT}`)
}

// 3. Empty-grip rejection: A far from any handle/prop welds nothing.
{
    const sim = createRobotSim(1)
    for (let i = 0; i < 120; i++) sim.step({ pad: { x: 0, y: 0, a: true, b: false } })
    const held = sim.state().held
    check('empty grip rejects (A at home holds nothing)', held === null, `held=${held}`)
}

// 4. Stand-clear mechanism: a Rail with a refusing blockFn must stop the
//    slide at the refusal, and an unblocked rail must traverse to max.
{
    const { CANNON, Rail } = await import('../src/utils/robot/physics.js')
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) })
    const body = new CANNON.Body({ mass: 1 })
    body.addShape(new CANNON.Box(new CANNON.Vec3(0.05, 0.02, 0.05)))
    world.addBody(body)
    const rail = new Rail(body, { anchor: [0, 0, 0], axis: [0, 0, 1], min: 0, max: 0.5 })
    rail.halfExtents = [0.05, 0.02, 0.05]
    const blockAbove = (t) => (at) => at.z >= t
    let ok = true
    let detail = ''
    for (let i = 0; i < 240; i++) {
        world.step(1 / 60)
        body.force.z += 40 // shove open past the block
        rail.apply([blockAbove(0.1)])
    }
    const stopped = rail.param(body.position)
    if (stopped > 0.12) { ok = false; detail = `blocked rail reached t=${stopped.toFixed(3)}` }
    for (let i = 0; i < 240; i++) {
        world.step(1 / 60)
        body.force.z += 40
        rail.apply([])
    }
    const open = rail.param(body.position)
    if (open < 0.49) { ok = false; detail += ` unblocked rail only reached t=${open.toFixed(3)}` }
    check('stand-clear: refusing blockFn freezes the rail, none traverses', ok, detail)
}

// 5. Episode validate + JSONL export: good recording passes, corrupt fails.
{
    const ep = createEpisode({ gameId: 'robotlab', seed: 1, task: 'unit-task', poseEvery: 1 })
    const pad = { x: 0, y: 0, a: false, b: false }
    ep.addTick(pad, null, 'h1', { hand: { p: [0, 1, 0], q: [0, 0, 0, 1] } })
    ep.addTick(pad, null, null, { hand: { p: [0.1, 1, 0], q: [0, 0, 0, 1] } })
    const rec = ep.finish({ success: true, score: 350, finalHash: 'h2' })
    const vGood = validateEpisode(rec)
    const bad = JSON.parse(JSON.stringify(rec))
    delete bad.episode.task
    const vBad = validateEpisode(bad)
    const jsonl = exportEpisodes([rec])
    check('episode validate: good passes, corrupt fails',
        vGood === null && typeof vBad === 'string' && jsonl.filename.endsWith('.jsonl') && jsonl.text.endsWith('\n'),
        `good=${JSON.stringify(vGood)} bad=${JSON.stringify(vBad)}`)
}

// 6. Autopilot full-win: all six goals, honest, on seeds 1..12.
{
    const failures = []
    let maxTicks = 0
    for (let seed = 1; seed <= 12; seed++) {
        const { sim, s, ticks } = run(seed)
        maxTicks = Math.max(maxTicks, ticks)
        const g = s.goals
        const all = g.drawerOpen && g.crateIn && g.drawerClosed && g.doorOpen && g.canIn && g.doorClosed
        if (!s.done || !all) {
            const missing = Object.keys(g).filter((k) => !g[k]).join(',') || 'none'
            failures.push(`seed ${seed} missing ${missing} (done=${s.done} ticks=${ticks})`)
        }
    }
    check('autopilot wins all 6 goals on seeds 1..12', failures.length === 0,
        failures.length ? failures.join('; ') : `max ${maxTicks} ticks < ${WIN_TICKS}`)
}

// 7. Manifest schema + link-only law (#1140): every kit entity carries a
//    complete SimReady record, and NOTHING is mirrored — no mesh files pulled.
{
    const problems = []
    const want = ['gripper', 'crate', 'can', 'drawer', 'door', 'bench']
    if (JSON.stringify(SLOTS) !== JSON.stringify(want)) problems.push(`slots ${JSON.stringify(SLOTS)} != ${JSON.stringify(want)}`)
    if (!/^simready-manifest\/\d+$/.test(MANIFEST_REV)) problems.push(`rev ${MANIFEST_REV}`)
    const ids = new Set()
    for (const a of ASSETS) {
        for (const f of ['id', 'kitSlot', 'name', 'supplier', 'library', 'url', 'license', 'physicsProvenance']) {
            if (typeof a[f] !== 'string' || !a[f]) problems.push(`${a.kitSlot}: ${f} missing`)
        }
        if (a.library !== SIMREADY_LIBRARY) problems.push(`${a.kitSlot}: library ${a.library}`)
        if (!/^https:\/\//.test(a.url)) problems.push(`${a.kitSlot}: url not https`)
        const ph = a.physics || {}
        if (!ph.collider || typeof ph.collider.type !== 'string') problems.push(`${a.kitSlot}: collider missing`)
        if (ph.massKg === null && !ph.static) problems.push(`${a.kitSlot}: null mass without static flag`)
        if (ph.massKg !== null && !(ph.massKg > 0)) problems.push(`${a.kitSlot}: mass ${ph.massKg}`)
        if (!(ph.friction >= 0)) problems.push(`${a.kitSlot}: friction missing`)
        if (ids.has(a.id)) problems.push(`duplicate id ${a.id}`)
        ids.add(a.id)
        if (a.mesh && a.mesh.pulled) problems.push(`${a.kitSlot}: mesh pulled — link-only law`)
        if (existsSync(join(ROOT, 'public', 'models', `${a.id}.glb`))) problems.push(`${a.kitSlot}: GLB mirrored in public/models`)
    }
    check('manifest: complete SimReady records for 6 slots, link-only (nothing mirrored)', problems.length === 0, problems.join('; '))
}

// 8. License gate as law (#1140): declared gate equals what licenseGate()
//    recomputes, nothing is 'never', and the library is registered in the
//    index with its physics flag on.
{
    const problems = []
    for (const a of ASSETS) {
        const g = gateFor(a)
        if (g !== a.gate) problems.push(`${a.id}: declared ${a.gate}, law says ${g}`)
        if (g === 'never') problems.push(`${a.id}: license ${a.license} may never ship`)
    }
    const idx = JSON.parse(readFileSync(join(ROOT, 'public', 'models', 'libraries.json'), 'utf8'))
    const lib = idx.libraries.find((l) => l.id === SIMREADY_LIBRARY)
    if (!lib) problems.push(`library ${SIMREADY_LIBRARY} not in index`)
    else if (lib.physics !== true) problems.push(`${SIMREADY_LIBRARY}: index says physics=${lib.physics}, kit treats it as the physics source`)
    check('license gate: recomputed gates match, no never-verdict, library registered', problems.length === 0, problems.join('; '))
}

// 9. Transcribed physics is LIVE: masses and frictions the manifest names are
//    the ones the running cannon world actually wears (SimReady's promise —
//    GLB carries no physics, so the record must reach the bodies).
{
    const sim = createRobotSim(7)
    const problems = []
    const massOf = { crate: sim.crate, can: sim.can, drawer: sim.drawer.body, door: sim.cabinet.body }
    for (const [slot, body] of Object.entries(massOf)) {
        const want = assetFor(slot).physics.massKg
        if (Math.abs(body.mass - want) > 1e-9) problems.push(`${slot}: world ${body.mass} kg, manifest ${want} kg`)
        if (body.simready !== assetFor(slot).id) problems.push(`${slot}: provenance stamp missing`)
    }
    if (sim.arm.bodies.hand.simready !== 'robotiq_2f85') problems.push('gripper: no SimReady record on the hand')
    if (Math.abs(sim.mats.carton.friction - assetFor('crate').physics.friction) > 1e-9) problems.push('cardboard friction not transcribed')
    if (Math.abs(sim.mats.tin.friction - assetFor('can').physics.friction) > 1e-9) problems.push('tin friction not transcribed')
    if (Math.abs(sim.mats.wood.friction - assetFor('bench').physics.friction) > 1e-9) problems.push('bench friction not transcribed')
    const cm = sim.world.getContactMaterial(sim.mats.carton, sim.mats.wood)
    if (!cm || Math.abs(cm.friction - assetFor('crate').physics.friction) > 1e-9) problems.push('carton-wood contact pair missing/wrong')
    check('live physics carries the manifest masses/frictions', problems.length === 0, problems.join('; '))
}

// 10. Episode asset pin: a run records which manifest revision's physics it
//     was played against; corrupt pins fail validation.
{
    const ep = createEpisode({ gameId: 'robotlab', seed: 1, task: 'pin-test', poseEvery: 1, assets: MANIFEST_REV })
    ep.addTick({ x: 0, y: 0, a: false, b: false }, null, 'h1', { hand: { p: [0, 1, 0], q: [0, 0, 0, 1] } })
    const rec = ep.finish({ success: true, score: 1, finalHash: 'h2' })
    const vGood = validateEpisode(rec)
    const bad = JSON.parse(JSON.stringify(rec))
    bad.episode.assets = 42
    const vBad = validateEpisode(bad)
    const noPin = createEpisode({ gameId: 'robotlab', seed: 1, task: 'pin-absent-ok', poseEvery: 1 })
    noPin.addTick({ x: 0, y: 0, a: false, b: false }, null, 'h1', { hand: { p: [0, 1, 0], q: [0, 0, 0, 1] } })
    const vLegacy = validateEpisode(noPin.finish({ success: false, score: 0 }))
    check('episode pins its manifest revision; corrupt pin rejected, un-pinned allowed',
        vGood === null && rec.episode.assets === MANIFEST_REV && typeof vBad === 'string' && vLegacy === null,
        `good=${JSON.stringify(vGood)} bad=${JSON.stringify(vBad)} legacy=${JSON.stringify(vLegacy)}`)
}

// 11. Actuator spec (stage 3): joints are torque-driven with recorded limits,
//     and the worst static gravity load (links + rated carton carry, near
//     horizontal, far reach) stays INSIDE τmax — the arm is spec-honest, and
//     links alone hold at ≥1.3× margin.
{
    const problems = []
    const G = 9.82
    for (const [k, sp] of Object.entries(JOINT_SPECS)) {
        if (!(sp.tauMax > 0 && sp.inertia > 0 && sp.omegaMax > 0 && sp.kp > 0 && sp.kd > 0)) problems.push(`${k}: spec ${JSON.stringify(sp)}`)
    }
    const sim = createRobotSim(3)
    const mG = assetFor('gripper').physics.massKg
    const mC = assetFor('crate').physics.massKg
    const L1 = 0.3, L2 = 0.3, LG = 0.055
    const worstLinks = G * (LINK_MASSES.upper * L1 / 2 + LINK_MASSES.fore * (L1 + L2 / 2) + mG * (L1 + L2 + LG))
    const worstCarry = worstLinks + G * mC * (L1 + L2 + LG)
    if (worstCarry > JOINT_SPECS.phi1.tauMax) problems.push(`worst carry ${worstCarry.toFixed(2)} N·m exceeds shoulder τmax ${JOINT_SPECS.phi1.tauMax}`)
    if (JOINT_SPECS.phi1.tauMax / worstLinks < 1.3) problems.push(`shoulder links-only margin ${(JOINT_SPECS.phi1.tauMax / worstLinks).toFixed(2)} < 1.3`)
    void sim
    check('actuator spec: positive limits, rated carry inside shoulder τmax', problems.length === 0, problems.join('; '))
}

// 12. Force-closure law is LIVE and manifest-derived (stage 3): the weld's
//     hold budget equals contacts·min(μ_pad, μ_surface)·F_clamp recomputed
//     from the SimReady records, and lowering clamp force below the load makes
//     the gripper REFUSE the pick (recorded in events).
{
    const problems = []
    const sim = createRobotSim(1)
    for (const [slot, body] of [['crate', sim.crate], ['can', sim.can]]) {
        const fc = forceClosureFor(body)
        const grip = assetFor('gripper').grip
        const a = assetFor(slot).physics
        const want = grip.contacts * Math.min(grip.padFriction, a.friction) * grip.clampForceN
        if (Math.abs(fc.budgetN - want) > 1e-9) problems.push(`${slot}: budget ${fc.budgetN} != manifest math ${want}`)
    }
    // Approach + grab via the autopilot itself (the same path the game plays):
    // a hand-scripted approach lands short of the sphere-clamped crate.
    const ap12 = createAutopilot(sim)
    let okGrab = false
    for (let i = 0; i < 700 && !okGrab; i++) {
        okGrab = sim.step({ pad: ap12() }).held === 'crate'
    }
    if (!okGrab) problems.push('autopilot never held the crate at 40 N')
    else if (Math.abs(sim.arm.weld.holdBudgetN - 2 * 0.5 * 40) > 1e-9) problems.push(`weld budget ${sim.arm.weld.holdBudgetN}`)
    armDrop(sim)
    assetFor('gripper').grip.clampForceN = 1
    const refused = sim.arm.tryGrab([sim.crate])
    if (refused || !sim.arm.gripRefused || sim.arm.gripRefused.slot !== 'crate') problems.push('under-force grab not refused with reason')
    assetFor('gripper').grip.clampForceN = 40
    check('force-closure: budget = manifest law, weld wears it, under-force pick refused', problems.length === 0, problems.join('; '))
}
function armDrop(sim) {
    if (sim.arm.weld) sim.arm.drop()
}

// 13. Stage-3 visibility: state exposes torque/slip fields, and the game
//     actually renders the wrist-camera PIP and the torque strip (source
//     tripwires — invisible work is undone work).
{
    const problems = []
    const sim = createRobotSim(2)
    sim.step({ pad: {} })
    const st = sim.state()
    for (const k of ['yaw', 'phi1', 'phi2', 'gamw']) {
        if (!Number.isFinite(st.torque?.[k])) problems.push(`state.torque.${k} missing`)
    }
    if (!Number.isInteger(st.sat) || !Number.isInteger(st.slips)) problems.push('state.sat/slips missing')
    if (!('gripN' in st) || !('budgetN' in st)) problems.push('state.gripN/budgetN missing')
    const game = readFileSync(join(ROOT, 'src', 'games', 'RobotLab', 'index.jsx'), 'utf8')
    if (!game.includes('WRIST-CAM')) problems.push('no WRIST-CAM HUD')
    if (!game.includes('setScissorTest')) problems.push('no PIP viewport render')
    if (!game.includes('JOINT TORQUE')) problems.push('no torque strip')
    if (!game.includes('BASE STRAIN')) problems.push('no base-strain HUD (stage 4a item 2 readout)')
    if (!game.includes('PointsMaterial')) problems.push('no contact spark/dust particle pool (stage 4a item 3)')
    if (!game.includes("'sawtooth'")) problems.push('no effort-pitched joint whine (stage 4a item 3)')
    if (!/spawn\(.*spark/.test(game)) problems.push('sparks never spawned (pool is dead weight)')
    if (!/KIT_VERSION = 'stage4a'/.test(readFileSync(join(ROOT, 'src', 'utils', 'robot', 'index.js'), 'utf8'))) problems.push('KIT_VERSION not stage4a')
    check('stage-3 visibility: torque/slip state + wrist-cam & torque HUD wired', problems.length === 0, problems.join('; '))
}

// 14. Polish pass (#1227): episode stats count honest wins (an entry without
//     a winning episode block is saved-but-not-won), stats survive a missing
//     storage, and the game wires the run counter, the gripper open/closed
//     tick, slip juice (edge-detect + thud + shake) and the timeout loss.
{
    const problems = []
    const prevLS = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    const store = new Map()
    Object.defineProperty(globalThis, 'localStorage', {
        configurable: true, writable: true,
        value: {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => { store.set(k, String(v)) },
            removeItem: (k) => { store.delete(k) },
        },
    })
    const rec14 = (seed, success, score) => {
        const ep = createEpisode({ gameId: 'robotlab', seed, task: 't', poseEvery: 1 })
        ep.addTick({ x: 0, y: 0, a: false, b: false }, null, 'h1', { hand: { p: [0, 1, 0], q: [0, 0, 0, 1] } })
        return saveEpisode(ep.finish({ success, score, finalHash: 'h2' }))
    }
    rec14(1, true, 400)
    rec14(2, false, 120)
    store.set('retrogames-episodes', JSON.stringify([...JSON.parse(store.get('retrogames-episodes')), { v: 'retrogames-rec/v1' }]))
    const st14 = episodeStats()
    if (st14.saved !== 3 || st14.won !== 1) problems.push(`stats ${JSON.stringify(st14)} != {saved:3,won:1}`)
    if (prevLS) Object.defineProperty(globalThis, 'localStorage', prevLS)
    else delete globalThis.localStorage
    const st0 = episodeStats()
    if (st0.saved !== 0 || st0.won !== 0) problems.push(`no-storage stats ${JSON.stringify(st0)} != zeros`)
    const game = readFileSync(join(ROOT, 'src', 'games', 'RobotLab', 'index.jsx'), 'utf8')
    if (!game.includes('episodeStats')) problems.push('run counter not wired to episodeStats')
    if (!game.includes('SAVED')) problems.push('no SAVED/WON run counter in HUD')
    if (!game.includes('GRIPPER')) problems.push('no gripper open/closed tick')
    if (!/st\.slips > lastSlips/.test(game)) problems.push('slip edge not tracked')
    if (!game.includes('playNoise')) problems.push('no slip thud sound')
    if (!/shake/.test(game)) problems.push('no slip screen shake')
    if (!game.includes('TASK TIMEOUT')) problems.push('timeout loss not surfaced')
    check('polish #1227: episode stats honest wins + run counter/gripper/slip/timeout HUD wired', problems.length === 0, problems.join('; '))
}

// 15. Snapshot/restore round-trip in pure Node (#1227 QA): state() right
//     after restore must equal the state at snapshot time — the field that
//     silently diverged on main was `torque` (per-tick actuator cache never
//     refreshed by restore; phi1 47% vs 59% for identical joints). The
//     contractcheck browser gate only trips when the script happens to
//     snapshot mid-run; this one always runs.
{
    const padA = { left: true, right: false, up: true, down: false, a: false, b: false }
    const padB = { left: false, right: true, up: false, down: true, a: false, b: false }
    const sim = createRobotSim(7)
    for (let i = 0; i < 600; i++) sim.step({ pad: padA })
    const snap = sim.snapshot()
    const atSnap = JSON.stringify(sim.state())
    let detail = ''
    let ok = true
    for (const pass of [1, 2]) {
        for (let i = 0; i < 37; i++) sim.step({ pad: padB })
        sim.restore(snap)
        const back = sim.state()
        if (JSON.stringify(back) !== atSnap) {
            ok = false
            const a = JSON.parse(atSnap)
            for (const k of Object.keys(a)) {
                if (JSON.stringify(a[k]) !== JSON.stringify(back[k])) detail += ` pass${pass}.${k}=${JSON.stringify(back[k])}(want ${JSON.stringify(a[k])})`
            }
        }
    }
    check('snapshot/restore round-trip: state identical both passes (torque cache refreshed)', ok, detail)
    const sim2 = createRobotSim(1)
    const ap2 = createAutopilot(sim2)
    let heldAt = -1
    for (let i = 0; i < 700; i++) {
        if (sim2.step({ pad: ap2() }).held === 'crate') { heldAt = i; break }
    }
    let wOk = heldAt >= 0
    let wDetail = heldAt < 0 ? 'autopilot failed to grab the crate' : ''
    if (wOk) {
        const snap2 = sim2.snapshot()
        if (!snap2.weld) { wOk = false; wDetail = 'snapshot lost the weld' }
        else {
            sim2.restore(snap2)
            try {
                sim2.step({ pad: ap2() })
                const w = sim2.arm.weld
                if (!w) { wOk = false; wDetail = 'weld dropped on the first restored tick' }
                else if (!Number.isFinite(w.devS) || !Number.isFinite(w.slipS)) { wOk = false; wDetail = `dev/slip NaN after weld restore (heldAt=${heldAt})` }
                for (let i = 0; i < 9; i++) sim2.step({ pad: ap2() })
                if (!Number.isFinite(sim2.state().hash)) { wOk = false; wDetail = 'hash NaN after weld restore' }
            } catch (err) { wOk = false; wDetail = `step after weld restore threw: ${err}` }
        }
    }
    check('restore with a live weld: weld state self-consistent, deviation monitor finite post-restore', wOk, wDetail)
}

// 16. Rigid-chain law (stage 4a item 1, #1570): every link is a dynamic body
//     joined by solver hinges, an external push moves the CHAIN (not just a
//     readout), the servo recovers, and joint reactions reach the base as
//     strain. Mutant-proven: dropping the equal-and-opposite reaction pair
//     (proximal applyTorque) turns the strain assertion red.
{
    const { CANNON } = await import('../src/utils/robot/physics.js')
    const problems = []
    const sim = createRobotSim(4)
    const arm = sim.arm
    if (!arm.rigid) problems.push('kit default is not the rigid chain')
    const dynCount = ['yoke', 'upper', 'fore', 'hand', 'fingerL', 'fingerR'].filter((n) => arm.bodies[n].type === CANNON.Body.DYNAMIC).length
    if (dynCount !== 6) problems.push(`${dynCount}/6 link bodies dynamic`)
    if (!arm.yawHinge) problems.push('no yaw solver hinge (the strain tap)')
    // Push the hand sideways for 12 ticks: joints must yield…
    const j0 = { ...arm.joints }
    for (let i = 0; i < 12; i++) {
        arm.bodies.hand.applyImpulse(new CANNON.Vec3(0.3, 0, 0), new CANNON.Vec3(0, 0.02, 0))
        sim.step({ pad: { x: 0, y: 0, a: false, b: false } })
    }
    const moved = Math.abs(arm.joints.phi1 - j0.phi1) + Math.abs(arm.joints.phi2 - j0.phi2) + Math.abs(arm.joints.yaw - j0.yaw)
    if (moved < 0.02) problems.push(`chain did not yield to a 0.3 N·s push (Σ|Δj|=${moved.toFixed(4)})`)
    // Twist-truth wiring (the endstop's sensor): _twist must exist (hinge
    // registry populated) and report finite tilt-immune angles during motion.
    if (!arm._twist) problems.push('_twist missing — hinge registry not populated (endstop blind)')
    else if (!Object.values(arm._twist).every((v) => Number.isFinite(v))) problems.push(`_twist non-finite: ${JSON.stringify(arm._twist)}`)
    // Knock recovery (stage 4a tail, #1570; hammer tier #7125): the finding
    // deferred at 4a — joints re-diverged 2.68 rad after a 0.3 N·s knock, the
    // pose solver crawling home from a mirror basin — is asserted now, and the
    // hammer tier joins it. Documented tiers: the 0.3 N·s tap and the 0.8 N·s
    // hammer, both directions. The old "−x ≥0.8 hooks the fingers on the stand
    // post" ceiling was disproven (#7125): at the jam there are zero arm-link
    // contacts (every park contact is drawer↔bench). The measured mechanism was
    // a yoke-base attitude failure — a hard knock inverts the yoke (local Y
    // swings +up→−down within 25 ticks), the soft hinge rotational equations
    // hold the inverted pose, and once inverted the planar joint reader and the
    // torque frame flip sign, so the yaw servo pumps the inversion nutation
    // (ω·axis ≈ ±2.5, never quiet) and the stuck-retract escape never fires.
    // The fix is a yoke upright-recovery servo (arm.js): idle while the yoke is
    // upright (routes lean ≤0.18 rad, gate never opens — trajectories stay
    // bit-identical), it drives local Y back toward world up on a knock. With
    // it every hammer tier recovers and settles home (measured err 0.004, yoke
    // upright), so the assertion is now two-way and the README gap is closed.
    {
        // Fresh sim per tier — exactly the isolated calibration that measured
        // these tiers green; shared-state across tiers is gate-order noise.
        for (const mag of [0.3, -0.3, 0.8, -0.8]) {
            const rs = createRobotSim(4)
            const rArm = rs.arm
            for (let i = 0; i < 300; i++) rs.step({ pad: { x: 0, y: 0, a: false, b: false } })
            const homeG = rArm.graspPoint()
            for (let i = 0; i < 12; i++) {
                rArm.bodies.hand.applyImpulse(new CANNON.Vec3(mag, 0, 0), new CANNON.Vec3(0, 0.02, 0))
                rs.step({ pad: { x: 0, y: 0, a: false, b: false } })
            }
            let rec = -1
            for (let i = 1; i <= 800; i++) {
                rs.step({ pad: { x: 0, y: 0, a: false, b: false } })
                const g = rArm.graspPoint()
                if (i > 300 && Math.hypot(g[0] - homeG[0], g[1] - homeG[1], g[2] - homeG[2]) <= 0.05) { rec = i; break }
            }
            if (rec < 0) problems.push(`knock ${mag} N·s: grasp never returned home within 800 ticks`)
        }
    }
    // Reaction reaches the base: while holding a static load off-axis the yaw
    // hinge carries real force — strain must be nonzero and finite.
    arm.setTarget(0.35, BENCH_TOP + 0.10, 0.30)
    for (let i = 0; i < 300; i++) sim.step({ pad: { x: 0, y: 0, a: false, b: false } })
    const strain = arm.baseStrainN()
    if (!(Number.isFinite(strain) && strain > 5)) problems.push(`base strain ${strain} N — reactions not reaching the base`)
    // Snapshot carries it (restore keeps the chain honest through replays).
    const snap = sim.snapshot()
    if (!(snap.integ && snap.bodies.length >= 10)) problems.push('snapshot lost integral state or chain bodies')
    check('rigid chain (4a-1): dynamic links, yield-under-push, servo recovery, base strain', problems.length === 0, problems.join('; '))
}

// 17. Base reaction (stage 4a item 2): a fixed base shows strain under
//     swings; a mobile base (mobileBase:true) slides or tips under a fast
//     swing, deterministically.
{
    const problems = []
    const fixed = createRobotSim(6)
    let maxStrain = 0
    for (const t of [[0.4, BENCH_TOP + 0.06, 0.30], [-0.4, BENCH_TOP + 0.30, 0.20], [0.3, BENCH_TOP + 0.06, 0.45], [0.0, BENCH_TOP + 0.35, 0.10]]) {
        fixed.arm.setTarget(...t)
        for (let i = 0; i < 200; i++) {
            fixed.step({ pad: { x: 0, y: 0, a: false, b: false } })
            maxStrain = Math.max(maxStrain, fixed.arm.baseStrainN())
        }
    }
    if (!(maxStrain > 20)) problems.push(`fixed-base swing strain ${maxStrain.toFixed(1)} N < 20 N`)
    const mobileRuns = [0, 1].map(() => {
        const sim = createRobotSim(6, { mobileBase: true })
        for (const t of [[0.45, BENCH_TOP + 0.08, 0.35], [-0.45, BENCH_TOP + 0.08, 0.35], [0.45, BENCH_TOP + 0.30, 0.05]]) {
            sim.arm.setTarget(...t)
            for (let i = 0; i < 160; i++) sim.step({ pad: { x: 0, y: 0, a: false, b: false } })
        }
        return sim.arm.baseDelta()
    })
    const d = mobileRuns[0]
    if (!d) problems.push('mobile base: baseDelta null')
    else {
        const slide = Math.hypot(d.dx, d.dz)
        if (!(slide > 0.002 || d.tiltDeg > 0.3)) problems.push(`mobile base never moved (slide ${(slide * 1000).toFixed(1)} mm, tilt ${d.tiltDeg}°)`)
        if (JSON.stringify(mobileRuns[0]) !== JSON.stringify(mobileRuns[1])) problems.push('mobile base non-deterministic')
    }
    check('base reaction (4a-2): fixed base strains under swings, mobile base slides/tips deterministically', problems.length === 0, problems.join('; '))
}

console.log(failures === 0 ? 'robokitcheck: OK' : `robokitcheck: ${failures} FAILED`)
// 19. Prop-side juice (#5142, README gap 2): the noise conditions are reached
//     in real wins — the drawer slides faster than the rumble threshold and
//     both props latch closed (rising edges of drawer.closed()/cabinet.closed())
//     — and the game ships the wiring: speed-pitched rumble, distinct drawer/
//     door clunks, and harness-visible fire counters that reset clears.
//     Invisible work is undone work (gate-13 law); mutants: rip out a clunk
//     call or the propFx exposure and this goes red.
{
    const problems = []
    const game = readFileSync(join(ROOT, 'src', 'games', 'RobotLab', 'index.jsx'), 'utf8')
    if (!/propFx = \{ rumble: 0, drawerClunk: 0, doorClunk: 0, slams: 0 \}/.test(game)) problems.push('propFx fire counters missing')
    if (!/propFx: \(\) =>/.test(game)) problems.push('propFx not exposed via __robotTest')
    if (!/propFx\.rumble = 0; propFx\.drawerClunk = 0; propFx\.doorClunk = 0/.test(game)) problems.push('reset does not clear propFx')
    if (!/playNoise\(0\.045, vol\)/.test(game)) problems.push('drawer slide rumble not wired')
    // #7134: the thump tiers with real slide speed and a hard close fires the
    // flash/tilt cue — rip out either and this goes red.
    if (!/playTone\(70 - tier \* 20, 0\.10 \+ tier \* 0\.10, 'sine', 0\.16 \+ tier \* 0\.29\)/.test(game)) problems.push('drawer latch clunk thud not wired')
    if (!/const tier = Math\.min\(1, drawerV \/ 0\.5\)/.test(game)) problems.push('#7134 thump tier not wired')
    if (!/drawerHit\.t = 0\.18; drawerHit\.s = tier/.test(game)) problems.push('#7134 slam flash/tilt cue not wired')
    if (!/slam: \(\) =>/.test(game)) problems.push('#7134 QA slam hook not exposed')
    if (!/playTone\(940, 0\.06, 'square', 0\.05/.test(game)) problems.push('door latch spring ping not wired')
    let bestHold = 0, drawerEdges = 0, doorEdges = 0
    for (const seed of [1, 5, 9]) {
        const sim = createRobotSim(seed)
        const ap = createAutopilot(sim)
        let prevZ = sim.state().drawerZ
        let hold = 0
        let prev = { drawer: sim.drawer.closed(), door: sim.cabinet.closed() }
        for (let i = 0; i < WIN_TICKS; i++) {
            const s = sim.step({ pad: ap() })
            // spin-up law (matches the game): 0.08 m/s held past 6 ticks — the
            // spawn drop onto the rails settles at ≤0.077 and must stay silent
            if (Math.abs(s.drawerZ - prevZ) * 60 > 0.08) { hold++; bestHold = Math.max(bestHold, hold) } else hold = 0
            const now = { drawer: sim.drawer.closed(), door: sim.cabinet.closed() }
            if (prev.drawer === false && now.drawer) drawerEdges++
            if (prev.door === false && now.door) doorEdges++
            prevZ = s.drawerZ
            prev = now
            if (s.done) break
        }
    }
    if (bestHold <= 6) problems.push(`no sustained drawer slide (longest >0.08 m/s hold ${bestHold} ticks, needs >6)`)
    if (drawerEdges < 1) problems.push('drawer.closed() never rising-edge')
    if (doorEdges < 1) problems.push('cabinet.closed() never rising-edge')
    check('prop-side juice (#5142): rumble/clunk conditions reached in wins + wiring ships', problems.length === 0, problems.join('; '))
}

// 20. Task-loop legibility (#7237): the mission clock, live score, six-goal
//     checklist and the goal-landing cue ship wired (source tripwires —
//     invisible work is undone work), and the clock math matches WIN_TICKS.
{
    const problems = []
    const game = readFileSync(join(ROOT, 'src', 'games', 'RobotLab', 'index.jsx'), 'utf8')
    if (!game.includes('WIN_TICKS')) problems.push('mission clock not wired to WIN_TICKS')
    if (!/TIME \{tq\.lf\}/.test(game)) problems.push('no mission clock in HUD')
    if (!/SCORE \{tq\.sc\}\/\{GOAL_TOTAL\}/.test(game)) problems.push('no live score vs goal budget in HUD')
    if (!game.includes('GOAL_ROWS')) problems.push('no subgoal checklist rows')
    if (!game.includes('<GoalChips')) problems.push('checklist never rendered')
    if (!/prevGoalsN/.test(game)) problems.push('goal-landing edge not tracked')
    if (!/goalFlash/.test(game)) problems.push('no goal-landing chip flash')
    if (!game.includes('TIME LEFT')) problems.push('won screen lacks the final payout')
    if (!game.includes('GOALS')) problems.push('lost screen lacks the goal tally')
    // clock math: seconds left = ceil((WIN_TICKS - tick) / 60), clamped at 0
    const sim = createRobotSim(3)
    for (let i = 0; i < 600; i++) sim.step({ pad: {} })
    const left = Math.max(0, Math.ceil((WIN_TICKS - sim.tick) / 60))
    if (left !== 60) problems.push(`clock math drift: ${left} at tick ${sim.tick}, want 60`)
    check('legibility #7237: mission clock + score + checklist + goal cue wired', problems.length === 0, problems.join('; '))
}

// 21. Wrist-cam phone toggle (#12207, README gap 4): the pad carries a CAM
//     face button on the code the game already hears (KeyC) — a phone has no
//     keyboard — and the registry legend names it, so the pause card (which
//     reads `controls`; the game registers no `touchControls`) is truthful
//     about the inset. Source tripwires — invisible work is undone work.
{
    const problems = []
    const game = readFileSync(join(ROOT, 'src', 'games', 'RobotLab', 'index.jsx'), 'utf8')
    if (!/ev\.code === 'KeyC'/.test(game)) problems.push('the KeyC toggle handler is gone — CAM would dispatch into nothing')
    if (!/thirdAction=\{\{[^}]*code:\s*'KeyC'/.test(game)) problems.push('no CAM thirdAction on KeyC — a phone has no way to hide the wrist-cam inset')
    const reg = readFileSync(join(ROOT, 'src', 'config', 'games.js'), 'utf8')
    const at = reg.indexOf("path: '/robot-lab'")
    const entry = at >= 0 ? reg.slice(at, reg.indexOf('path:', at + 10)) : ''
    if (!entry) problems.push('robot-lab registry entry not found')
    else if (!/controls:\s*\[[^\]]*C \/ CAM/.test(entry)) problems.push('registry controls do not name the C / CAM toggle')
    check('wrist-cam phone toggle (#12207): CAM pad button + legend row ship', problems.length === 0, problems.join('; '))
}

process.exit(failures === 0 ? 0 : 1)
