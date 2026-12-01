// grindcamcheck — #4316: the camera is a SOLID BODY, pure Node.
// Proves: the game boots with the rig wired; the witness line never puts the
// camera below the ridden surface; bails at five park features settle with the
// camera above ground; every feature × heading × mode sweep stays clear; the
// air pose pulls back and tilts down at the landing; the tumble pose settles
// closer and higher; the lift eases (no snaps); every RAILS axis keeps
// CAM_RAIL_R of respect for the camera body (#4343 L4); and index.jsx cannot
// re-grow a private copy of the pose math (the single-source pin).
// Run: npm run grindcamcheck
// Kill-line (the #601 mutant pattern): delete the final clamp in
// camrig.js place() — "LAW" — this check goes red on the sweep/tumble rows.
// L4 kill-lines: set CAM_RAIL_R = 0, or drop the rail term from clear()/clamp()
// in camrig.js — the witness-rail row and the ride-sweep row go red.

import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { parkHeight, BOUND, SECRET, RAILS, railAt, railClosest } from '../src/games/GrindCity/park.js'
import { makeCamRig, camPose, camClearance, LIFT_RATE, CAM_RAIL_R } from '../src/games/GrindCity/camrig.js'
import { botPad, makeBot } from '../src/games/GrindCity/planner.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const dt = 1 / 60
let fails = 0
const ok = (name, cond, extra = '') => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
    if (!cond) fails++
}

// The exact per-frame path index.jsx runs after its lerp: resolve the
// smoothed candidate against the park, then the post-shake clamp.
function frame(rig, st) {
    const ideal = camPose(st, { mode: modeOf(st), attract: false })
    const p = { x: ideal.pos.x, y: ideal.pos.y, z: ideal.pos.z }
    const r = rig.place(p, { x: st.x, y: st.y + 0.9, z: st.z }, dt)
    rig.clamp(p)
    return { p, clear: camClearance(p.x, p.y, p.z), ...r }
}
// mirror of index.jsx wantAction (minus revertCam, a presentation timer the
// laws don't consume — chase vs action both take the collision pass)
const modeOf = (st) => (st.grinding || st.manual || st.stall || st.railGrab || st.airBig || st.airGrab ? 'action' : 'chase')

// ── #4343 L4 helpers — INDEPENDENT measurement (own segment maths, so the
// law can't pass by sharing a bug with the fix) ──────────────────────────────
const railNear = (p) => {
    let best = { d: Infinity, id: '' }
    for (const r of RAILS) {
        const vx = r.bx - r.ax, vy = r.by - r.ay, vz = r.bz - r.az
        const L2 = vx * vx + vy * vy + vz * vz
        let t = L2 === 0 ? 0 : ((p.x - r.ax) * vx + (p.y - r.ay) * vy + (p.z - r.az) * vz) / L2
        t = Math.max(0, Math.min(1, t))
        const d = Math.hypot(p.x - (r.ax + vx * t), p.y - (r.ay + vy * t), p.z - (r.az + vz * t))
        if (d < best.d) best = { d, id: r.id }
    }
    return best
}

// ── boot + determinism smoke ───────────────────────────────────────────────
{
    const s = makeGame(1, 'run'); s.phase = 'play'
    const rig = makeCamRig()
    let bad = 0, minC = Infinity
    for (let t = 0; t < 60; t++) {
        step(s, { left: false, right: false, up: false, down: false, a: false, b: false })
        const f = frame(rig, stateOf(s))
        if (f.clear < -1e-9) bad++
        if (f.clear < minC) minC = f.clear
    }
    ok('the game boots and the rig drives 60 clean ticks', bad === 0, `min clear ${minC.toFixed(2)} m`)
}

// ── L1 over the WITNESS line (the same bot grindcheck scores the win by) ──
{
    const s = makeGame(7, 'run'); s.phase = 'play'
    const bot = makeBot()
    const rig = makeCamRig()
    let bad = 0, minC = Infinity, minAt = -1, tumble = 0
    let worst = null
    let minRail = Infinity, railAt_ = -1, railId = ''
    for (let t = 1; t <= 1800; t++) {
        const st = stateOf(s)
        step(s, botPad(st, bot))
        const f = frame(rig, stateOf(s))
        if (stateOf(s).phase === 'tumble') tumble++
        if (f.clear < -1e-9) { bad++; if (!worst) worst = `t=${t} clear=${f.clear.toFixed(2)} at ${f.p.x.toFixed(1)},${f.p.z.toFixed(1)}` }
        if (f.clear < minC) { minC = f.clear; minAt = t }
        const rp = railNear(f.p)
        if (rp.d < minRail) { minRail = rp.d; railAt_ = t; railId = rp.id }
    }
    const end = stateOf(s)
    ok('#4316 the witness line rides 1800 ticks with the camera NEVER under the park',
        bad === 0, `min clear ${minC.toFixed(2)} m @t${minAt}${worst ? ' FIRST: ' + worst : ''} letters=${Object.keys(end.letters).length}/5 bails=${end.stats ? 0 : 0}`)
    ok('#4343 L4 the witness line keeps CAM_RAIL_R off every rail axis',
        minRail >= CAM_RAIL_R - 1e-9, `min ${minRail.toFixed(2)} m (${railId}) @t${railAt_} — bar 0.055 + near 0.1 + shake 0.25 ≤ ${CAM_RAIL_R}`)
    ok('…and the witness line really rode the park (letters prove the transitions)',
        Object.keys(end.letters).length >= 4, `${Object.keys(end.letters).length}/5 letters`)
}

// ── bail spots: forced short-landings INSIDE the worst features ────────────
const SPOTS = [
    { k: 'bowl (5 m)', x: 40, z: -7, hd: Math.PI, spd: 5 },
    { k: 'halfpipe throat', x: -35, z: 0, hd: Math.PI / 2, spd: 6 },
    { k: 'trench floor', x: 5, z: 7, hd: Math.PI / 2, spd: 5 },
    { k: 'secret bowl', x: SECRET.x, z: SECRET.z, hd: 0, spd: 4 },
    { k: 'drop-in (deck edge)', x: 6, z: -31.5, hd: Math.PI / 2, spd: 5 },
]
let tumbleSeen = 0
{
    for (const sp of SPOTS) {
        const s = makeGame(7, 'run'); s.phase = 'play'
        Object.assign(s, { x: sp.x, z: sp.z, y: parkHeight(sp.x, sp.z) + 1.5, heading: sp.hd, speed: sp.spd, air: true, vy: -14 })
        // the DEV 'bail' shape: a flip that cannot finish before touchdown
        s.airTrick = { t: 0, flip: 1, flipDir: 1, flipRot: 90, spin: 0, rot: 0 }
        const rig = makeCamRig()
        let bad = 0, minC = Infinity, tum = 0, prevLift = 0, snap = false, grew = false
        for (let t = 1; t <= 240; t++) {
            step(s, { left: false, right: false, up: false, down: false, a: false, b: false })
            const st = stateOf(s)
            const f = frame(rig, st)
            if (st.phase === 'tumble') tum++
            if (Math.abs(f.lift - prevLift) > LIFT_RATE * dt * 1.01) snap = true   // L3 watcher (must stay false)
            if (f.lift > prevLift + 1e-9) grew = true
            prevLift = f.lift
            if (f.clear < -1e-9) bad++
            if (f.clear < minC) minC = f.clear
        }
        ok(`#4316 bail at the ${sp.k}: tumble plays, the camera stays above the surface every tick, and any lift EASED (no snap)`,
            tum > 0 && bad === 0 && !snap, `tumble=${tum}f min clear ${minC.toFixed(2)} m lift${grew ? '+' : ''}${snap ? ' SNAPPED' : ''}${bad ? ' UNDER' : ''}`)
        if (tum > 0) tumbleSeen++
    }
}
ok('every bail spot tumbled (the injections really bailed)', tumbleSeen === SPOTS.length, `${tumbleSeen}/${SPOTS.length}`)

// ── feature × heading × mode sweep (edges, transitions, air poses) ─────────
{
    const FEATS = [
        ...SPOTS.map((sp) => ({ x: sp.x, z: sp.z })),
        { x: 18, z: -4 },        // THE SPOT stairs
        { x: 18, z: -5.5 },      // the stair-top ledge lip
        { x: -15, z: 14.3 },     // roof deck
        { x: 6, z: -32 },        // upper deck slab
        { x: BOUND - 4, z: 0 },  // east edge past the bowl
        { x: 0, z: -(BOUND - 4) },  // north edge past the deck
    ]
    const MODES = ['chase', 'action', 'replay']
    let bad = 0, ticks = 0, minC = Infinity, minWhere = ''
    for (const ft of FEATS) {
        for (let h = 0; h < 12; h++) {
            const hd = h * Math.PI / 6
            const rig = makeCamRig()
            let px = ft.x, pz = ft.z
            for (let t = 0; t < 50; t++) {
                px += Math.cos(hd) * 0.5; pz += Math.sin(hd) * 0.5
                const mode = MODES[(h + Math.floor(t / 17)) % MODES.length]
                const air = t % 17 === 9   // a pop of air at every combo, selling the pullback path
                const st = { x: px, y: parkHeight(px, pz) + (air ? 1.2 : 0), z: pz, heading: hd, speed: 6,
                    vy: air ? 2 : 0, airRise: air ? 1.2 : 0, airBig: false, airGrab: null, railGrab: null,
                    grinding: false, manual: false, stall: false, air, phase: 'play' }
                const ideal = camPose(st, { mode, attract: false })
                const p = { x: ideal.pos.x, y: ideal.pos.y, z: ideal.pos.z }
                rig.place(p, { x: st.x, y: st.y + 0.9, z: st.z }, dt)
                rig.clamp(p)
                const c = camClearance(p.x, p.y, p.z)
                ticks++
                if (c < -1e-9) bad++
                if (c < minC) { minC = c; minWhere = `${ft.x},${ft.z} h${h} ${mode} t${t}` }
            }
        }
    }
    ok(`#4316 sweep: ${FEATS.length} features × 12 headings × ${MODES.join('/')} (${ticks} poses), zero frames under the park`,
        bad === 0, `min clear ${minC.toFixed(2)} m${bad ? ` first-bad ${minWhere}` : ''}`)
    // the bowl really blocked (proves the sweep bites, not just open sky)
    {
        const rig = makeCamRig()
        const sk = { x: 42, y: parkHeight(42, -7) + 0.9, z: -7 }
        const f0 = camPose({ x: 42, y: parkHeight(42, -7), z: -7, heading: Math.PI, speed: 6, phase: 'play', air: false }, { mode: 'chase' })
        const r = rig.place({ ...f0.pos }, sk, dt)
        ok('the sweep had real blocks to catch (bowl-rim pose is blocked, resolved legal)',
            r.blocked && camClearance(f0.pos.x, f0.pos.y, f0.pos.z) < 0,
            `ideal clear ${camClearance(f0.pos.x, f0.pos.y, f0.pos.z).toFixed(2)} m — slid to s=${r.s.toFixed(2)}, lifted`)
    }
}

// ── L2/feature laws on the pose itself ─────────────────────────────────────
{
    // ground chase over the plaza east of the trench, rolling +z into the drop
    const g = { x: 5, y: parkHeight(5, 2), z: 2, heading: Math.PI / 2, speed: 9, phase: 'play', air: false, vy: 0, airRise: 0 }
    const air = { ...g, air: true, vy: 3, airRise: 2.2 }   // launched off the lip toward the trench floor
    const gp = camPose(g, { mode: 'chase' }), ap = camPose(air, { mode: 'chase' })
    const dg = Math.hypot(gp.pos.x - g.x, gp.pos.z - g.z), da = Math.hypot(ap.pos.x - air.x, ap.pos.z - air.z)
    ok('#4316 the air pose pulls BACK (camera farther from the skater)', da > dg + 0.5, `ground ${dg.toFixed(2)} m → air ${da.toFixed(2)} m`)
    ok('#4316 the air pose tilts DOWN at the landing (aim sinks below chest level over a drop)',
        ap.look.y < air.y + 0.7 && parkHeight(air.x + Math.cos(air.heading) * 5, air.z + Math.sin(air.heading) * 5) < air.y,
        `look ${gp.look.y.toFixed(2)} → ${ap.look.y.toFixed(2)} (skater ${air.y.toFixed(2)})`)
    ok('#4316 the landing aim reaches down-range (gaze extends past the board toward the ground ahead)',
        (ap.look.z - air.z) > (gp.look.z - g.z), `lead ${(gp.look.z - g.z).toFixed(2)} → ${(ap.look.z - air.z).toFixed(2)} m`)
    const tum = camPose({ ...g, phase: 'tumble' }, { mode: 'chase' })
    const dT = Math.hypot(tum.pos.x - g.x, tum.pos.z - g.z)
    ok('#4316 the tumble pose settles closer AND higher behind the skater',
        dT < dg && tum.pos.y - g.y > gp.pos.y - g.y, `dist ${dg.toFixed(2)}→${dT.toFixed(2)} m, high ${(gp.pos.y - g.y).toFixed(2)}→${(tum.pos.y - g.y).toFixed(2)} m`)
}

// ── clamp is the last word (shake cannot push the body under) ───────────────
{
    const rig = makeCamRig()
    const p = { x: 38, z: -7, y: parkHeight(38, -7) - 0.4 }
    rig.clamp(p)
    ok('post-shake clamp pulls a buried camera back over the surface',
        camClearance(p.x, p.y, p.z) >= -1e-9, `bowl-floor centre lifted to clear ${camClearance(p.x, p.y, p.z).toFixed(2)} m`)
}

// ── #4343 L4 ride sweep: grind every rail, both directions, all modes ─────
{
    let bad = 0, ticks = 0, minC = Infinity
    let minPost = Infinity, minPostWhere = '', minIdeal = Infinity, minIdealAt = ''
    for (const r of RAILS) {
        const len = Math.hypot(r.bx - r.ax, r.bz - r.az)
        const dir = Math.atan2(r.bz - r.az, r.bx - r.ax)
        const steps = Math.ceil(len / 0.12) + 1
        for (const hd of [dir, dir + Math.PI]) {
            for (const mode of ['chase', 'action', 'replay']) {
                const rig = makeCamRig()
                let px = r.ax, pz = r.az
                const ux = Math.cos(hd), uz = Math.sin(hd)
                for (let t = 0; t < steps; t++) {
                    px += ux * 0.12; pz += uz * 0.12
                    const railY = railAt(r, railClosest(r, px, pz).t).y
                    const st = { x: px, y: railY + 0.06, z: pz, heading: hd, speed: 6, phase: 'play',
                        air: false, vy: 0, airRise: 0, grinding: false, manual: false, stall: false,
                        railGrab: null, airBig: false, airGrab: null }
                    const ideal = camPose(st, { mode, attract: false }).pos
                    const b = railNear(ideal)
                    if (b.d < minIdeal) { minIdeal = b.d; minIdealAt = `${r.id} ${mode} t${t}` }
                    const p = { x: ideal.x, y: ideal.y, z: ideal.z }
                    rig.place(p, { x: st.x, y: st.y + 0.9, z: st.z }, dt)
                    rig.clamp(p)
                    const a = railNear(p)
                    ticks++
                    if (a.d < CAM_RAIL_R - 1e-9) { bad++; if (!minPostWhere) minPostWhere = `${r.id} ${mode} t${t} → ${a.id} ${a.d.toFixed(2)} m` }
                    if (a.d < minPost) minPost = a.d
                    const c = camClearance(p.x, p.y, p.z)
                    if (c < -1e-9) bad++
                    if (c < minC) minC = c
                }
            }
        }
    }
    ok(`#4343 L4 ride sweep: ${RAILS.length} rails × both directions × chase/action/replay (${ticks} poses) — the cam body never enters a rail tube, and stays over the ground`,
        bad === 0, `min rail dist ${minPost.toFixed(2)} m, min ground clear ${minC.toFixed(2)} m${bad ? ` first-bad ${minPostWhere}` : ''}`)
    ok('#4343 L4 the sweep had real bites to catch (some ideal poses sit inside a rail tube before the pass)',
        minIdeal < CAM_RAIL_R, `closest ideal ${minIdeal.toFixed(2)} m (${minIdealAt}) vs ${CAM_RAIL_R} m keep-off`)
}

// ── single-source pins: the proof can never drift from what renders ────────
{
    const here = fileURLToPath(new URL('.', import.meta.url))
    const idx = readFileSync(here + '../src/games/GrindCity/index.jsx', 'utf8')
    const simSrc = readFileSync(here + '../src/games/GrindCity/sim.js', 'utf8')
    ok('index.jsx renders THE pose (camPose) and cannot re-grow private mode-offset math',
        idx.includes('camPose(vst,') && !/const back = camMode/.test(idx))
    ok('the landing projection borrows the sim gravity (one parabola, exported)',
        /export const G = 9\.8 \* 1\.35/.test(simSrc))
}

console.log(`\ngrindcamcheck: ${fails ? `RED — ${fails} FAILED` : 'ALL GREEN'}`)
process.exit(fails ? 1 : 0)
