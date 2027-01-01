// WWI DOGFIGHT — the Node audit. No browser: this imports the SAME sim.js
// and levels.js the tab mounts and proves the issue's muscles before a
// pixel is painted:
//
//   - the flight model: trim converges to the closed terminal-speed form,
//     the stall contract drops the nose, a zoom climb pays for its metres,
//     and gliding NEVER gains energy (drag must always have teeth);
//   - ballistics: the sim's bullet integrator is held tick-for-tick against
//     an independent harness integration of the same equations, drop included;
//   - the rounds ledger: belt + flying + hit + missed == total, per plane,
//     EVERY tick — a NaN belt once quietly disarmed the whole patrol, and
//     only an exact ledger every tick catches that as a failure, not a calm sky.
//
// Plus: the real autopilot WINS both patrols (all bandits by the gun, never
// by an AI crash — a win over scenery proves nothing), determinism three
// ways, and the SLACK rule: every patrol re-flown with rounds out of the
// belt AND metres off the deck must still be won.
//
//   npm run dogfightcheck              the audit (~1 s)
//   npm run dogfightcheck -- --mutate  + ten mutants that MUST die
import { MISSION_COUNT, buildMission } from '../src/games/Dogfight/levels.js'
import {
    CFG, FIXED_DT, G, newGame, step, pilotInput, replay, stateHash, predictHit, tailThreat, leadPoint, boxState, BOX_FENCE,
} from '../src/games/Dogfight/sim.js'

const args = process.argv.slice(2)
const MUT = args.includes('--mutate')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

// exact per-plane ledger: a consumed round lives in exactly one of four places
const ledgerOk = (g) => [g.p, ...g.foes].every((q) =>
    q.belt + q.hits + q.missed + g.bullets.filter((b) => b.owner === q.id).length === q.total)
const finiteOk = (g) => [g.p, ...g.foes].every((q) =>
    [q.x, q.y, q.z, q.v, q.yaw, q.pitch, q.roll, q.belt].every(Number.isFinite))

// --------------------------------------------------------------- construction ----
section('CONSTRUCTION — patrols carve honestly')
for (let i = 0; i < MISSION_COUNT; i++) {
    let threw = null, m = null
    try { m = buildMission(i) } catch (e) { threw = e }
    ok(!threw, `mission ${i}: buildMission threw — ${threw && threw.message}`)
    if (!m) continue
    ok(m.enemies.length >= 2, `${m.name}: ${m.enemies.length} bandits — a patrol needs a formation`)
    ok(m.enemies.every((e) => e.y > m.player.y), `${m.name}: the opening zoom climb IS the game — every bandit must spawn above the scout`)
    ok(m.enemies.every((e) => Math.hypot(e.x - m.arena.cx, e.z - m.arena.cz) < m.arena.r) &&
        Math.hypot(m.player.x - m.arena.cx, m.player.z - m.arena.cz) < m.arena.r, `${m.name}: a spawn outside the patrol box`)
    ok(m.clock >= 120 && m.clock <= 240, `${m.name}: clock ${m.clock}s is not a dogfight duration`)
}

// ----------------------------------------------------------------- flight model ----
function scratch(idx = 0) {
    const g = newGame(idx)
    // the physics lab needs an EMPTY sky but a LIVE patrol: clearing the
    // foes entirely would trip the win condition on tick one and freeze
    // the whole sim — a harness that grades a frozen world is green theatre.
    g.foes.forEach((f, k) => { f.x = 6000 + k * 50; f.z = 6000; f.belt = f.total = 0 })
    return g
}

section('FLIGHT — trim, stall, zoom, and the energy ledger (drag must have teeth)')
{
    // TRIM: full throttle, level: v converges to sqrt((T−d0)/dK), altitude held
    const g = scratch()
    g.p.y = 400; g.p.pitch = 0
    const vTerm = Math.sqrt((CFG.thrust - CFG.drag0) / CFG.dragK)
    for (let t = 0; t < 900; t++) step(g, { roll: 0, pitch: 0, throttle: 1, fire: false })
    ok(Math.abs(g.p.v - vTerm) < 1, `trim: v settled ${g.p.v.toFixed(2)} m/s, the closed form says ${vTerm.toFixed(2)}`)
    ok(Math.abs(g.p.y - 400) < 0.6, `trim: level flight drifted ${(g.p.y - 400).toFixed(2)} m — trim is not level`)

    // STALL: a wing at 24 m/s MUST warn and MUST drop its own nose
    const gs = scratch()
    gs.p.y = 420; gs.p.v = 24; gs.p.pitch = 0
    const y0 = gs.p.y
    let sawStall = false
    for (let t = 0; t < 90; t++) {
        step(gs, { roll: 0, pitch: 0, throttle: 0, fire: false })
        sawStall = sawStall || gs.events.some((e) => e.type === 'stall')
        gs.events.length = 0
    }
    ok(sawStall, 'stall: a wing at 24 m/s never printed the stall warning')
    ok(gs.p.pitch < -0.05, `stall: the nose stayed at ${gs.p.pitch.toFixed(3)} rad — a stalled wing must drop the nose`)
    ok(gs.p.y < y0 - 5, `stall: the scout held ${gs.p.y.toFixed(1)} m while "stalled" — it must come down`)

    // ZOOM: speed is altitude in disguise — the metres gained are PAID in m/s
    const gz = scratch()
    gz.p.y = 300; gz.p.v = 90
    const h0 = gz.p.y, v0 = gz.p.v, H0 = gz.p.y + (v0 * v0) / (2 * G)
    for (let t = 0; t < 60; t++) step(gz, { roll: 0, pitch: 0.9, throttle: 0, fire: false })
    const H1 = gz.p.y + (gz.p.v * gz.p.v) / (2 * G)
    ok(gz.p.y > h0 + 20, `zoom: the pull bought only ${(gz.p.y - h0).toFixed(1)} m from 90 m/s — that is not a wing`)
    ok(gz.p.v < v0 - 8, `zoom: altitude rose and the speed stayed at ${gz.p.v.toFixed(1)} m/s — that is a lift fan, not a biplane`)
    ok(H1 < H0, `zoom: total energy GAINED ${(H1 - H0).toFixed(1)} m with the throttle shut — free energy`)

    // GLIDE: cut the engine and the energy ledger must only ever go down
    const gg = scratch()
    gg.p.y = 500; gg.p.v = 80
    let prevH = gg.p.y + (gg.p.v * gg.p.v) / (2 * G)
    const Hstart = prevH
    let gained = 0
    for (let t = 0; t < 300; t++) {
        step(gg, { roll: 0, pitch: 0, throttle: 0, fire: false })
        const H = gg.p.y + (gg.p.v * gg.p.v) / (2 * G)
        if (H > prevH + 1e-9) gained++
        prevH = H
    }
    ok(gained === 0, `glide: the energy ledger ROSE on ${gained} ticks with zero throttle — drag is not paying its toll`)
    ok(prevH < Hstart - 40, `glide: 10 s of gliding lost only ${(Hstart - prevH).toFixed(1)} m of energy — drag is decorative`)
}

// ------------------------------------------------------------------- ballistics ----
section('BALLISTICS — the sim integrator held to an independent integration, drop included')
{
    const g = scratch()
    g.p.x = 0; g.p.y = 300; g.p.z = 0; g.p.yaw = 0; g.p.pitch = 0; g.p.v = 60; g.p.belt = 5; g.p.total = 5
    step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
    const bullet = g.bullets[g.bullets.length - 1]
    ok(!!bullet, 'script: the gun fired nothing')
    let hx = bullet.x, hy = bullet.y, hz = bullet.z
    const hvx = bullet.vx, hvz = bullet.vz
    let hvy = bullet.vy
    let maxDelta = 0, ticks = 0
    for (let t = 0; t < 24 && g.bullets.includes(bullet); t++) {
        hvy -= G * FIXED_DT
        const sp = Math.hypot(hvx, hvy, hvz)
        const steps = Math.max(1, Math.ceil((sp * FIXED_DT) / 3))
        for (let s = 0; s < steps; s++) {
            hx += (hvx * FIXED_DT) / steps
            hy += (hvy * FIXED_DT) / steps
            hz += (hvz * FIXED_DT) / steps
        }
        step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: false })
        ticks++
        if (g.bullets.includes(bullet)) {
            maxDelta = Math.max(maxDelta, Math.abs(hx - bullet.x), Math.abs(hy - bullet.y), Math.abs(hz - bullet.z))
        }
    }
    ok(maxDelta < 1e-9, `ballistics: the sim bullet diverged from the harness integrator by ${maxDelta} m after ${ticks} ticks`)
    const tSec = ticks * FIXED_DT
    ok(300 - hy > 0.5 * G * tSec * tSec * 0.9, `ballistics: the tracer dropped only ${(300 - hy).toFixed(2)} m in ${tSec.toFixed(2)} s — a flat tracer is the archery flat-shot bug at 400 m/s`)

    // predictHit honesty: approves the bore-line shot, refuses the vertical
    const gp = newGame(0)
    gp.p.x = 0; gp.p.y = 300; gp.p.z = 0; gp.p.yaw = 0; gp.p.pitch = 0; gp.p.v = 60
    const foe = gp.foes[0]
    foe.x = 0; foe.y = 300; foe.z = 250; foe.yaw = 0; foe.pitch = 0; foe.v = 0
    const t1 = predictHit(gp, gp.p, foe)
    ok(t1 >= 0, `predictHit: a dead-level shot at a foe ON the bore line was refused (t=${t1})`)
    foe.y = 450
    ok(predictHit(gp, gp.p, foe) < 0, 'predictHit: a level shot approved a foe 150 m overhead — the receipt approves anything')
}

// ---------------------------------------------------------------------- the lead ----
// #13106 scout: the gunsight pip draws sim.leadPoint — the receipt-honest
// intercept (round speed = muzzle + shooter's 0.4v, drop included). A pip
// the receipt refuses is worse than no pip: it is a lie the pilot learns to
// trust. Nose on the pip, the integrator must agree. (The pilot's POLICY aim
// deliberately over-leads — pilotInput's note — so this grades the pip, not
// the autopilot's nose.)
section('LEAD — the gunsight pip is the sim\'s own solve: nose on the pip, the round arrives')
{
    const g = newGame(0)
    const me = g.p
    const foe = g.foes[0]
    // a crossing shot: the foe 320 m out, crossing right at speed, level
    me.x = 0; me.y = 220; me.z = 0; me.yaw = 0; me.pitch = 0; me.v = 78; me.jamT = 0
    foe.x = 0; foe.y = 220; foe.z = 320; foe.yaw = Math.PI / 2; foe.pitch = 0; foe.v = 60
    const lp = leadPoint(me, foe)
    ok(lp.x > foe.x + 10, `lead: the pip did not lead a crossing foe (dx ${(lp.x - foe.x).toFixed(1)} m) — a pip glued to the foe is a postcard, not a sight`)
    ok(lp.y > foe.y + 1, `lead: the pip did not climb for bullet drop (dy ${(lp.y - foe.y).toFixed(1)} m)`)
    // the honesty check: nose on the pip, the integrator's own receipt agrees
    me.yaw = Math.atan2(lp.x - me.x, lp.z - me.z)
    me.pitch = Math.atan2(lp.y - me.y, Math.hypot(lp.x - me.x, lp.z - me.z))
    const t = predictHit(g, me, foe)
    ok(t >= 0, `lead: aimed at the pip, the receipt refused the shot (t=${t}) — the pip lies`)
}

// ------------------------------------------------------------------- the box ----
section('BOX — the fence line is the courtesy line: boxState tells the cockpit when the patrol box is crossed')
{
    const g = newGame(0)
    const { cx, cz, r } = g.arena
    const me = g.p
    ok(Math.abs(g.arena.r * BOX_FENCE - g.arena.r * 0.82) < 1e-9, `box: BOX_FENCE drifted off the bandits' 0.82 r fence — the tell and the autopilot now disagree about home`)
    // dead centre: home, never "out"
    me.x = cx; me.z = cz; me.yaw = 0
    let bs = boxState(g)
    ok(!bs.out && bs.d === 0, `box: the arena centre read as outside (d=${bs.d}) — the cue would fire at home`)
    // one metre INSIDE the fence: still inside — the cue fires on the wrong side
    me.x = cx + r * BOX_FENCE - 1; me.z = cz
    bs = boxState(g)
    ok(!bs.out, `box: a plane 1 m inside the fence read as out — the tell cries wolf at the merge`)
    // one metre PAST it: out, and the distance is the pilot's own
    me.x = cx + r * BOX_FENCE + 1; me.z = cz
    bs = boxState(g)
    ok(bs.out && Math.abs(bs.d - (r * BOX_FENCE + 1)) < 1e-6, `box: past the fence the tell lied (d=${bs.d}, expected ${(r * BOX_FENCE + 1).toFixed(1)}) — a home distance the pilot cannot trust`)
    ok(Math.abs(bs.fence - r * BOX_FENCE) < 1e-9, `box: the fence radius is not the autopilot's line — the courtesy moved`)
    // nose on the centre: home reads dead ahead (the arrow's zero)
    me.x = cx + 400; me.z = cz; me.yaw = -Math.PI / 2 // fwd = -x, straight at the centre
    bs = boxState(g)
    ok(Math.abs(bs.home) < 1e-9, `box: nose on the centre, home read ${bs.home.toFixed(3)} rad off dead ahead — the arrow would point the wrong way`)
}

// ------------------------------------------------------------------ the ledger ----
section('LEDGER — belt + flying + hit + missed == total, every tick, every plane')
{
    const g = newGame(0)
    let breaks = 0, nans = 0
    g.p.belt = g.p.total = 2
    for (let t = 0; t < 300 && !g.end; t++) {
        step(g, pilotInput(g))
        if (!ledgerOk(g)) breaks++
        if (!finiteOk(g)) nans++
        g.events.length = 0
    }
    ok(breaks === 0, `ledger: broke on ${breaks} ticks — rounds went for a walk uncounted`)
    ok(nans === 0, `ledger: ${nans} ticks with NaN in a plane — a NaN belt feeds the gun NOTHING and looks like a peaceful sky (it did, once)`)

    const gd = newGame(0)
    gd.p.belt = 0; gd.p.total = 0
    const n0 = gd.bullets.length
    let dryHeard = false
    for (let t = 0; t < 30; t++) {
        step(gd, { roll: 0, pitch: 0, throttle: 0.8, fire: true })
        if (gd.events.some((e) => e.type === 'dry')) dryHeard = true
        gd.events.length = 0
    }
    ok(dryHeard, 'dry: an empty belt never clicked — the pilot must HEAR an empty gun')
    ok(gd.bullets.length === n0, 'script: a dry scout fired bullets from nothing')
    ok(gd.p.belt === 0, 'script: the dry shot went negative-ammo')
}

// ------------------------------------------------------- every patrol, won ----
function drivePatrol(i, opts = {}) {
    const g = newGame(i)
    if (opts.belt) g.p.belt = g.p.total = opts.belt
    if (opts.alt) g.p.y = opts.alt
    let ledBreaks = 0, nans = 0, maxHeat = 0, pilotJam = false, reattacks = 0
    const cap = g.clock * 30 + 60
    while (!g.end && g.tick < cap) {
        const inp = pilotInput(g)
        g.cmds.push({ tick: g.tick, in: inp })
        step(g, inp)
        if (!ledgerOk(g)) ledBreaks++
        if (!finiteOk(g)) nans++
        maxHeat = Math.max(maxHeat, g.p.heat)
        if (g.events.some((e) => e.type === 'jam' && e.who === g.p.id)) pilotJam = true
        for (const e of g.events) if (e.type === 'reattack') reattacks++
        g.events.length = 0
    }
    return { g, ledBreaks, nans, maxHeat, pilotJam, reattacks }
}

const receipts = {}
for (let i = 0; i < MISSION_COUNT; i++) {
    section(`PATROL ${i} — ${buildMission(i).name}: the autopilot IS the attract demo, and it wins`)
    const t0 = Date.now()
    const { g, ledBreaks, nans, maxHeat, pilotJam, reattacks } = drivePatrol(i)
    ok(g.end === 'win', `patrol ${i}: the autopilot did not WIN: end=${g.end} why="${g.why}" at tick ${g.tick}`)
    ok(g.tick < g.clock * 30, `patrol ${i}: the fuel died first (${g.tick} ticks) — a timed-out demo is a tie nobody asked for`)
    ok(g.foes.every((f) => !f.alive && f.hp <= 0), `patrol ${i}: a bandit survived the witness`)
    ok(g.p.hp > 0, `patrol ${i}: the pilot won by dying too`)
    ok(g.p.hits >= 2 * g.foes.length, `patrol ${i}: only ${g.p.hits} pilot hits for ${g.foes.length} bandits — kills must come from the PILOT's gun, not scenery accidents`)
    ok(g.p.fired > 0 && g.p.fired < 40, `patrol ${i}: the pilot spent ${g.p.fired} rounds — the receipt gate must shoot like a duellist, not spray`)
    ok(g.p.missed <= 3, `patrol ${i}: ${g.p.missed} rounds missed — predictHit is a receipt, not a suggestion`)
    ok(maxHeat <= 0.5, `patrol ${i}: the duellist's barrel reached ${(maxHeat * 100).toFixed(0)}% — receipt-gated bursts must live inside the discipline band, else heat is decorative for the pilot too`)
    ok(!pilotJam, `patrol ${i}: the receipt-gated pilot JAMMED the gear — bursts that never touch redline must never touch the stop zone either`)
    ok(ledBreaks === 0, `patrol ${i}: the rounds ledger broke on ${ledBreaks} ticks`)
    ok(nans === 0, `patrol ${i}: ${nans} NaN ticks`)
    const foeShots = g.foes.reduce((s, f) => s + f.fired, 0)
    ok(foeShots > 0, `patrol ${i}: the bandits never fired once — a sky with no return fire is a shooting gallery (a NaN belt once made exactly this, quietly)`)
    ok(reattacks === 0, `patrol ${i}: the re-attack fired against the WITNESS — a pilot who is shooting has not missed the merge; the trigger reads the gun and must be structurally silent here`)

    // determinism, three ways
    const g2 = replay(i, g.cmds.map((c) => ({ ...c })), { maxTicks: g.tick + 2 })
    ok(stateHash(g2) === stateHash(g), `patrol ${i}: replay of the recorded stream diverged`)
    const again = drivePatrol(i)
    ok(stateHash(again.g) === stateHash(g), `patrol ${i}: re-solving produced a different patrol — the pilot is not pure`)
    const mid = g.cmds.filter((c) => c.tick > 30 && c.tick < g.tick - 30 && c.in && Math.abs(c.in.roll) > 0.3)
    ok(mid.length > 0, `patrol ${i}: the witness never banked hard — the pilot stream is suspiciously still`)
    if (mid.length) {
        const drop = mid[Math.floor(mid.length / 2)].tick
        const g3 = replay(i, g.cmds.filter((c) => c.tick !== drop).map((c) => ({ ...c })), { maxTicks: g.tick + 150 })
        ok(stateHash(g3) !== stateHash(g), `patrol ${i}: dropping the stick at tick ${drop} changed NOTHING — a hash-blind referee`)
    }

    // SLACK: rounds out of the belt AND metres off the deck
    const base = g.p.total
    const sl = drivePatrol(i, { belt: base - 20, alt: buildMission(i).player.y - 40 })
    ok(sl.g.end === 'win', `patrol ${i}: SLACK FAILED — belt ${base - 20}, alt −40 m ends ${sl.g.end} "${sl.g.why}" (used ${sl.g.p.fired}, hp ${sl.g.p.hp}); a perfect-solver win is not a human-winning design`)
    ok(sl.g.p.hp > 0, `patrol ${i}: the slack pilot won by dying too`)
    ok(sl.reattacks === 0, `patrol ${i}: the re-attack fired against the SLACK witness — the slack pilot still fires at the merge, so the trigger must stay silent`)
    for (const cut of [30, 45]) {
        const slB = drivePatrol(i, { belt: base - cut })
        ok(slB.g.end === 'win', `patrol ${i}: belt ${base - cut} ended ${slB.g.end} "${slB.g.why}"`)
        ok(slB.reattacks === 0, `patrol ${i}: the re-attack fired against the belt−${cut} witness`)
    }
    ok(Date.now() - t0 < 5000, `patrol ${i}: ${Date.now() - t0} ms — this audit must stay a second, not a minute`)
    receipts[i] = { ticks: g.tick, rounds: g.p.fired, missed: g.p.missed, hp: g.p.hp, maxHeat: +maxHeat.toFixed(3), foeShots, slackTicks: sl.g.tick, slackHp: sl.g.p.hp, ms: Date.now() - t0 }}

// ------------------------------------------------- second fight, for the pilot who MISSED ----
section('SECOND FIGHT — a silent pilot who misses the merge gets a committed re-attack (#13186)')
for (let i = 0; i < MISSION_COUNT; i++) {
    // the evader: the audit autopilot's own flight law, trigger discipline
    // removed — it chases, it breaks when threatened, it NEVER fires. That is
    // the shape of "missed the merge": the bandits settle into the long-range
    // hold and the sky goes quiet. The contract this section grades is
    // COMMIT + PRESS: the lead commits a run, the run penetrates inside the
    // envelope, and the flight re-arms. Conversion to hits is the defender's
    // job — a pilot who REACTS to the committed attacker recreates the merge;
    // this witness does not, and that is the point of the witness.
    const g = newGame(i)
    let reattacks = 0, firstAt = -1, minRange = 1e9
    const cap = g.clock * 30 + 60
    while (!g.end && g.tick < cap) {
        step(g, { ...pilotInput(g), fire: false })
        for (const e of g.events) if (e.type === 'reattack') { reattacks++; if (firstAt < 0) firstAt = g.tick }
        const runner = g.foes.find((f) => f.alive && f.attack > 0)
        if (runner && firstAt >= 0) minRange = Math.min(minRange, Math.hypot(g.p.x - runner.x, g.p.y - runner.y, g.p.z - runner.z))
        g.events.length = 0
    }
    ok(g.p.fired === 0, `patrol ${i}: the evader fired — this witness is not the missed-merge shape`)
    ok(reattacks >= 1, `patrol ${i}: the silent hold stayed SILENT — a pilot who never fired got no second fight (end=${g.end} at tick ${g.tick})`)
    ok(firstAt >= 0 && firstAt < g.clock * 30, `patrol ${i}: the re-attack came at tick ${firstAt} — past the mission clock it is decoration, not a second fight`)
    ok(minRange < 220, `patrol ${i}: the committed run held its distance (closest ${minRange === 1e9 ? 'never' : minRange.toFixed(0) + ' m'} to the pilot) — a commit that never penetrates the tightest envelope is a stunt flight`)
}

// --------------------------------------------------------------------- heat ----
section('HEAT — sustained fire reddens the Vickers; spray buys misses, and receipts dry up')
{
    const g = scratch()
    g.p.y = 300; g.p.pitch = 0; g.p.v = 60; g.p.belt = 60; g.p.total = 60
    step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
    const cold = g.bullets[g.bullets.length - 1]
    ok(cold && cold.dev === 0, `heat: a COLD gun spawned a ${(cold ? cold.dev : -1)} rad deviation — the discipline band must shoot dead straight`)

    // spray: hold the trigger from tick 0. The barrel reddens, says so, walks
    // its tracers — and past redline the synchronization gear SEIZES (jam
    // epilogue). Fresh spawns are captured the tick they leave the muzzle,
    // so the cone-equivalence undo is exactly one tick of gravity (age 1).
    let sawOverheat = false, sawJam = false, peakHeat = 0
    let hotExists = false, hotConeOk = true
    const walkSigns = []
    let prevSeq = g.bulletSeq
    for (let t = 0; t < 120 && !sawJam; t++) {
        step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
        sawOverheat = sawOverheat || g.events.some((e) => e.type === 'overheat')
        sawJam = sawJam || g.events.some((e) => e.type === 'jam' && e.who === g.p.id)
        peakHeat = Math.max(peakHeat, g.p.heat)
        if (g.bulletSeq !== prevSeq) {
            prevSeq = g.bulletSeq
            const b = g.bullets[g.bullets.length - 1]
            if (b && b.dev > CFG.heatSpread * 0.5) {
                hotExists = true
                const f = { x: Math.sin(g.p.yaw), y: Math.sin(g.p.pitch), z: Math.cos(g.p.yaw) * Math.cos(g.p.pitch) }
                const vy0 = b.vy + G * FIXED_DT * b.age
                const ax = b.vx * f.x + vy0 * f.y + b.vz * f.z
                const perp = Math.hypot(b.vx - f.x * ax, vy0 - f.y * ax, b.vz - f.z * ax)
                hotConeOk = hotConeOk && Math.abs(perp - ax * b.dev) < 1e-6
                walkSigns.push(Math.sign(b.vx - f.x * ax))
            }
        }
        g.events.length = 0
    }
    ok(g.p.fired >= 12, `heat: the spray only got ${g.p.fired} rounds off — a held trigger must at least reach the stop zone`)
    ok(peakHeat >= 0.9, `heat: ${g.p.fired} rounds downrange peaked the barrel at ${(peakHeat * 100).toFixed(0)}% — it should be glowing`)
    ok(sawOverheat, 'heat: the barrel went red without a word — the overheat event never fired')
    ok(sawJam, `jam: 120 ticks of held redline trigger never seized the gear — the heat rule has no epilogue (got ${g.p.fired} rounds)`)
    ok(hotExists, 'heat: no redline round ever left the muzzle — nothing to judge the cone on')
    ok(hotConeOk, 'heat: a hot bullet sideways speed ≠ its recorded cone — the tracer flies a different lie than the gauge tells')
    ok(new Set(walkSigns).size > 1, 'heat: redline rounds all drifted the same way — the cone must walk, not bias')

    {
        // the seizure is REAL: holding the trigger now produces nothing — no
        // bullet, no belt draw, ledger intact — until the gear frees itself
        const belt0 = g.p.belt, seq0 = g.bulletSeq
        let jamLedger = true
        for (let t = 0; t < 60; t++) {
            step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
            if (!ledgerOk(g)) jamLedger = false
            g.events.length = 0
        }
        ok(g.p.belt === belt0 && g.bulletSeq === seq0, `jam: the seized gun still drew rounds (belt ${belt0} -> ${g.p.belt}) — the seizure is theatre`)
        ok(jamLedger, 'jam: the rounds ledger broke while the gear was seized')
        let cleared = false
        for (let t = 0; t < CFG.jamTicks + 30 && !cleared; t++) {
            step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
            cleared = cleared || g.events.some((e) => e.type === 'jamclear' && e.who === g.p.id)
            g.events.length = 0
        }
        ok(cleared, `jam: gear still seized ${CFG.jamTicks + 30} ticks after the seizure — the stopper never comes out`)
        for (let t = 0; t < 12; t++) step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
        ok(g.p.belt < belt0, 'jam: the gun stayed shut after jamclear — the clear never fed back into the trigger')
    }

    // silence cools: six seconds hands back a cold, honest gun
    for (let t = 0; t < 200; t++) step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: false })
    ok(g.p.heat === 0, `heat: 6.6 s of silence left the barrel at ${(g.p.heat * 100).toFixed(0)}% — a hot Vickers must cool`)
    step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
    const cooled = g.bullets[g.bullets.length - 1]
    ok(cooled && cooled.dev === 0, 'heat: the cooled barrel still shot crooked — the cool-down never fed back into the cone')

    // receipts with heat folded in: 250 m on the bore is a hit cold, refused hot
    const gp = newGame(0)
    gp.p.x = 0; gp.p.y = 300; gp.p.z = 0; gp.p.yaw = 0; gp.p.pitch = 0; gp.p.v = 60
    const foe = gp.foes[0]
    foe.x = 0; foe.y = 300; foe.z = 250; foe.yaw = 0; foe.pitch = 0; foe.v = 0
    ok(predictHit(gp, gp.p, foe) >= 0, 'heat: a cold gun refused a dead-level 250 m shot — the cone broke the base promise')
    gp.p.heat = 0.95
    ok(predictHit(gp, gp.p, foe) < 0, 'heat: a red-hot barrel still got a 250 m receipt — spray is still free after all')
    gp.p.heat = 0
    ok(predictHit(gp, gp.p, foe) >= 0, 'heat: receipts did not return with a cold barrel — the heat never was in the aim')
    gp.p.jamT = 50
    ok(predictHit(gp, gp.p, foe) < 0, 'jam: a seized gear still issued a 250 m receipt — the pilot would fire a bullet that cannot exist')
    gp.p.jamT = 0
    ok(predictHit(gp, gp.p, foe) >= 0, 'jam: receipts stayed away after the clear — the seizure outstayed its welcome in the solver')
}

// --------------------------------------------------------------------- danger ----
section('DANGER — a motionless pilot gets shot at (fake danger is the NaN-belt failure mode with extra steps)')
{
    const g = newGame(0)
    for (let t = 0; t < 600 && !g.end; t++) { step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: false }); g.events.length = 0 }
    const fired = g.foes.reduce((s, f) => s + f.fired, 0)
    ok(fired > 0, 'the patrol let a motionless scout fly 20 s without a single round past the canopy')
}

// ------------------------------------------------------------------- mutants ----
if (MUT) {
    section('MUTATIONS — each one MUST turn an honest check red')
    const tryMut = (name, patch, probe) => {
        const base = probe()
        ok(base, `mutation harness broken: baseline for '${name}' is already false`)
        const save = { ...CFG }
        if (patch) Object.assign(CFG, patch)
        let verdict = true
        try { verdict = probe() } finally { Object.assign(CFG, save) }
        console.log(`  mut ${name}: ${verdict ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
        ok(!verdict, `${name} SURVIVED — a check stopped touching this rule`)
    }
    tryMut('no-stall (24 m/s flies level — the ASI white arc is a lie)', { stallOn: false }, () => {
        const g = scratch()
        g.p.y = 420; g.p.v = 24
        let ev = false
        for (let t = 0; t < 60; t++) { step(g, { roll: 0, pitch: 0, throttle: 0, fire: false }); ev = ev || g.events.some((e) => e.type === 'stall'); g.events.length = 0 }
        return ev && g.p.pitch < -0.05 && g.p.y < 410
    })
    tryMut('flat-tracers (no bullet gravity at 400 m/s)', { bulletGravity: false }, () => {
        const g = scratch()
        g.p.y = 300; g.p.pitch = 0; g.p.v = 60
        step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
        const b = g.bullets[g.bullets.length - 1]
        for (let t = 0; t < 12; t++) step(g, null)
        return g.bullets.includes(b) ? 300 - b.y > 0.5 * G * (12 / 30) ** 2 * 0.9 : false
    })
    tryMut('frictionless (no drag — energy from nowhere, no terminal speed)', { dragOn: false }, () => {
        const g = scratch()
        g.p.y = 400
        const vTerm = Math.sqrt((CFG.thrust - CFG.drag0) / CFG.dragK)
        for (let t = 0; t < 900; t++) step(g, { roll: 0, pitch: 0, throttle: 1, fire: false })
        return Math.abs(g.p.v - vTerm) < 1
    })
    tryMut('eternal-belt (the gun feeds itself)', { consume: false }, () => {
        const g = newGame(0)
        g.p.belt = 2; g.p.total = 2
        let broke = false
        for (let t = 0; t < 200 && !g.end; t++) {
            step(g, { roll: 0, pitch: 0, throttle: 0.8, fire: true })
            if (!ledgerOk(g)) broke = true
            g.events.length = 0
        }
        // baseline honesty: the belt MUST run out (to exactly zero, ledger
        // intact). The mutant leaves extra rounds in flight AND keeps the
        // belt warm — either way this predicate must go false.
        return !broke && g.p.belt === 0
    })
    tryMut('BB-gun aim (hit radius /5 — receipts stop becoming hits)', { hitScale: 0.2 }, () => {
        // predictHit is NOT scaled by hitScale — under this mutant the
        // receipt approves ±5 m hits the bullets cannot collect, so the
        // pilot's ledger of misses is what proves the mismatch.
        const { g } = drivePatrol(0)
        return g.end === 'win' && g.p.hits >= 2 * g.foes.length && g.p.missed <= 3
    })
    tryMut('no-elevator (pitchRate /45 — nothing aims or recovers)', { pitchRate: 0.02 }, () => {
        const g = scratch()
        for (let t = 0; t < 30; t++) step(g, { roll: 0, pitch: 1, throttle: 0.8, fire: false })
        return g.p.pitch > 0.1
    })
    tryMut('anaemic-bank (turn /12 — the bank flies nowhere)', { turn: 0.15 }, () => {
        const { g } = drivePatrol(0)
        return g.end === 'win'
    })
    tryMut('soft-hands (jamOn off — the redline gear never seizes, the trigger is free)', { jamOn: false }, () => {        const g = scratch()
        g.p.y = 300; g.p.v = 60; g.p.belt = 60; g.p.total = 60
        let ev = false
        for (let t = 0; t < 120; t++) {
            step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
            ev = ev || g.events.some((e) => e.type === 'jam')
            g.events.length = 0
        }
        return ev
    })
    tryMut('cold-for-ever (heatOn off — the barrel never warms, spray is free)', { heatOn: false }, () => {
        const g = scratch()
        g.p.y = 300; g.p.v = 60; g.p.belt = 60; g.p.total = 60
        let ev = false, peak = 0
        for (let t = 0; t < 250; t++) {
            step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
            ev = ev || g.events.some((e) => e.type === 'overheat')
            peak = Math.max(peak, g.p.heat)   // peak, not end: a seized barrel cools mid-hold
            g.events.length = 0
        }
        return ev && peak >= 0.9
    })
    tryMut('stiff-barrel (heat climbs but tracers stay flat — the gauge is theatre)', { heatSpread: 0 }, () => {
        const g = scratch()
        g.p.y = 300; g.p.v = 60; g.p.belt = 60; g.p.total = 60
        let peak = 0, lastDev = -1, prevSeq = g.bulletSeq
        for (let t = 0; t < 90; t++) {
            step(g, { roll: 0, pitch: 0, throttle: 0.85, fire: true })
            peak = Math.max(peak, g.p.heat)
            if (g.bulletSeq !== prevSeq) { prevSeq = g.bulletSeq; lastDev = g.bullets[g.bullets.length - 1].dev }
            g.events.length = 0
        }
        return peak >= 0.9 && lastDev > 0
    })
}

section('FUEL — the tank announces itself: T-30 amber, T-10 red, each exactly once (#11230)')
{
    const g = newGame(0)
    g.p.hp = 999   // the witness must live to hear the whole tank run dry
    const calls = []
    const cap = g.clock * 30 + 5
    while (!g.end && g.tick < cap) {
        const inp = pilotInput(g)
        step(g, { ...inp, fire: false })   // no kills — the sortie runs to fuel dry
        for (const e of g.events) if (e.type === 'fuelow') calls.push({ left: e.left, tick: g.tick })
        g.events.length = 0
    }
    ok(g.end === 'time', `fuel: the sortie ended as "${g.end}" — it must run to fuel dry for the alarm to prove itself`)
    ok(calls.length === 2, `fuel: ${calls.length} fuelow calls (${JSON.stringify(calls.map((c) => c.left))}) — expected exactly [30, 10], one per threshold`)
    ok(calls[0] && calls[0].left === 30 && calls[1] && calls[1].left === 10, `fuel: the calls were ${JSON.stringify(calls.map((c) => c.left))} — T-30 amber must come before T-10 red`)
    // the UNITS: T-30 must land with 30 real seconds left, not 30 ticks (a
    // clock*30-tick mixup once made the "T-30" call fire with 1 second left)
    ok(calls[0] && calls[0].tick === (g.clock - 30) * 30, `fuel: the T-30 call fired at tick ${calls[0] && calls[0].tick}, expected ${(g.clock - 30) * 30} — the threshold is in SECONDS`)
    ok(calls[1] && calls[1].tick === (g.clock - 10) * 30, `fuel: the T-10 call fired at tick ${calls[1] && calls[1].tick}, expected ${(g.clock - 10) * 30} — the threshold is in SECONDS`)
}

section('TAIL — the six-o\'clock geometry: one pure read the light and the pilot share (#11401)')
{
    const g = newGame(0)
    const f = g.foes[0]
    // the nose at yaw 0 / pitch 0 faces +z: ahead is +z, astern is -z
    g.p.yaw = 0
    g.p.pitch = 0
    const put = (dx, dy, dz) => { f.x = g.p.x + dx; f.y = g.p.y + dy; f.z = g.p.z + dz; f.alive = true }
    put(0, 0, 150)
    ok(tailThreat(g) === null, `tail: a bandit 150m AHEAD is not a tail threat — got ${JSON.stringify(tailThreat(g))}`)
    put(0, 0, -150)
    const t1 = tailThreat(g)
    ok(t1 !== null && t1.foe === f && Math.round(t1.d) === 150,
        `tail: a bandit 150m astern must read as the threat at 150m — got ${JSON.stringify(t1 && { d: t1.d })}`)
    put(0, 0, -221)
    ok(tailThreat(g) === null, `tail: 221m astern is beyond CFG.tailRange (${CFG.tailRange}) — must read null`)
    put(0, 0, -219)
    ok(tailThreat(g) !== null, `tail: 219m astern is inside CFG.tailRange — must read the foe`)
    // the dot boundary: astern but off the axis — a beam bandit, dot −0.288
    put(-200, 0, -60)
    ok(tailThreat(g) === null, `tail: dot ${(-60 / Math.hypot(200, 60)).toFixed(3)} is outside CFG.tailDot (${CFG.tailDot}) — a beam bandit is not on your tail`)
    // inside BOTH bounds: dot −0.707 at 212 m
    put(-150, 0, -150)
    ok(tailThreat(g) !== null, `tail: dot −0.707 at 212m is inside both bounds — must read the foe`)
    // the sky reads the living: a downed bandit and a dead pilot read nothing
    put(0, 0, -150)
    f.alive = false
    ok(tailThreat(g) === null, `tail: a DOWNED bandit astern is not a threat`)
    g.p.alive = false
    ok(tailThreat(g) === null, `tail: a dead pilot has no six o'clock`)
    g.p.alive = true
    f.alive = true
    // purity: the read writes nothing — the hash must not move under it
    const h0 = stateHash(g)
    tailThreat(g)
    ok(stateHash(g) === h0, `tail: tailThreat must be pure — the state hash moved under it`)
}

section('WRECK — the kill fall answers the ground: the wreck call tells the sky, the deck crossing tells the earth (#13152)')
{
    // A bandit shot down at 300 m must tell the whole story: the wreck call
    // (deadT 20) announces the fall, and the deck crossing announces the
    // landing — exactly once each, in that order, the impact on the crossing's
    // OWN tick, at the spot where the fall began (the dead branch freezes
    // x/z). Two identical runs must print the identical story, and the story
    // must leave the ledger and the finite contract intact.
    const run = () => {
        const g = newGame(0)
        const f = g.foes[0]
        // an empty sky around the witness: the wingmen park far off with dry
        // belts, so the win condition cannot fire mid-fall
        g.foes.slice(1).forEach((q, k) => { q.x = 6000 + k * 50; q.z = 6000; q.belt = q.total = 0 })
        f.x = g.arena.cx + 220; f.z = g.arena.cz; f.y = 300
        const x0 = f.x, z0 = f.z
        f.hp = 0; f.alive = false; f.deadT = 0 // the shape a killing blow leaves
        const story = []
        let prevY = f.y
        let wreckTick = -1, impactTick = -1, impactFaction = -1
        for (let t = 0; t < 200 && !g.end; t++) {
            step(g, { roll: 0, pitch: 0, throttle: 1, fire: false })
            for (const e of g.events) {
                if (e.type === 'wreck' && e.who === f.id) { wreckTick = g.tick; story.push(`wreck@${g.tick}`) }
                if (e.type === 'impact' && e.who === f.id) { impactTick = g.tick; impactFaction = e.faction; story.push(`impact@${g.tick}`) }
            }
            if (prevY > CFG.deck && f.y <= CFG.deck) story.push(`crossed@${g.tick}`)
            prevY = f.y
            g.events.length = 0
        }
        return { g, f, story, x0, z0, wreckTick, impactTick, impactFaction }
    }
    const a = run(), b = run()
    ok(a.wreckTick > 0, `wreck: a bandit shot down at 300 m never printed the wreck call`)
    ok(a.impactTick > 0, `wreck: the fall from 300 m never answered the deck — no impact event`)
    ok(a.wreckTick < a.impactTick, `wreck: the ground answered (tick ${a.impactTick}) before the sky was told (tick ${a.wreckTick}) — the fall must be announced first`)
    ok(a.story.filter((s) => s.startsWith('impact')).length === 1, `wreck: ${a.story.filter((s) => s.startsWith('impact')).length} impact events — the crossing must announce exactly once`)
    const crossed = Number((a.story.find((s) => s.startsWith('crossed')) || 'x@-1').split('@')[1])
    ok(a.impactTick === crossed, `wreck: impact fired at tick ${a.impactTick}, the deck was crossed at ${crossed} — the ground must answer on the crossing's own tick`)
    ok(a.impactFaction === 1, `wreck: the impact event carried faction ${a.impactFaction} — a bandit's fall must read faction 1`)
    ok(Math.abs(a.f.x - a.x0) < 1e-9 && Math.abs(a.f.z - a.z0) < 1e-9,
        `wreck: the landing spot drifted (${a.f.x.toFixed(2)},${a.f.z.toFixed(2)}) from where the fall began (${a.x0},${a.z0}) — the dead branch must freeze x/z`)
    ok(a.f.y <= CFG.deck, `wreck: the witness came to rest at y=${a.f.y.toFixed(1)} — it must be at or below the deck`)
    ok(a.story.join(',') === b.story.join(',') && stateHash(a.g) === stateHash(b.g),
        `wreck determinism: two identical runs printed ${a.story.join(',')} vs ${b.story.join(',')}`)
    ok(ledgerOk(a.g) && finiteOk(a.g), `wreck: the fall broke the rounds ledger or the finite contract`)

    // the no-double-report law: a wing that crashed ALIVE into the deck (the
    // 'crash' path) starts its dead branch under the deck line — the crash
    // already answered the ground, and the fall must not announce it twice.
    // One tick above the deck, nose down at min speed: the crash is forced
    // on the first tick whatever the bandit autopilot commands (one tick of
    // elevator cannot climb what gravity takes in a third of a second).
    const g2 = newGame(0)
    const f2 = g2.foes[0]
    g2.foes.slice(1).forEach((q, k) => { q.x = 6000 + k * 50; q.z = 6000; q.belt = q.total = 0 })
    f2.x = g2.arena.cx + 220; f2.z = g2.arena.cz
    f2.y = CFG.deck + 0.05; f2.pitch = -1.2; f2.v = CFG.minSpeed
    let crashes = 0, impacts = 0, wrecks = 0
    for (let t = 0; t < 90 && !g2.end; t++) {
        step(g2, { roll: 0, pitch: 0, throttle: 1, fire: false })
        for (const e of g2.events) {
            if (e.type === 'crash' && e.who === f2.id) crashes++
            if (e.type === 'impact' && e.who === f2.id) impacts++
            if (e.type === 'wreck' && e.who === f2.id) wrecks++
        }
        g2.events.length = 0
    }
    ok(crashes === 1, `wreck: a wing one tick above the deck, nose down, crashed ${crashes} times — the crash path must fire exactly once`)
    ok(impacts === 0, `wreck: a deck crash double-announced — ${impacts} impact events after the crash; the ground was already answered`)
    ok(wrecks === 0, `wreck: a crashed wing (hp intact) printed the wreck call — wreck is for airframes shot down, not for the deck's own kills`)
}

console.log(`\ndogfightcheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
console.log(`receipts: ${JSON.stringify(receipts)}`)
fails.forEach((f) => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
