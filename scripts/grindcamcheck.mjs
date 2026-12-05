// grindcamcheck — #4316: the camera is a SOLID BODY, pure Node.
// Proves: the game boots with the rig wired; the witness line never puts the
// camera below the ridden surface; bails at five park features settle with the
// camera above ground; every feature × heading × mode sweep stays clear; the
// air pose pulls back and tilts down at the landing; the tumble pose settles
// closer and higher; the lift eases (no snaps); every RAILS axis keeps
// CAM_RAIL_R of respect for the camera body (#4343 L4); the depth-keyed
// framing lifts deep-pit shots past the flat-ground cap but never cranes on
// shallow ground (#4369 item 2); the pin eases — no radial jitter at a rim
// seam — reaches its target, and buys lens at the pinch (#4369 items 3+6);
// and the REPLAY cam rides the witness line through the bowl/pipe clear
// (#4369 item 5). index.jsx cannot re-grow a private copy of the pose math
// (the single-source pin).
// Run: npm run grindcamcheck
// Bare `--mutate` (the #601 nightly form) runs the roster in fresh children —
// #4343 items 2–7 asked for the manual kill-lines to become permanent:
//   clampgut   — gut clamp() (the post-shake last word)
//   railzero / railclear / railpush — L4: kill the rail radius / the walk's
//              rail term / the clamp's vertical push-out
//   riseflat   — delete the rise over the highest ground on the line
//   liftsnap   — apply the lift instantly (L3 dies)
//   depthflat  — pin the lift cap back to the flat-ground LIFT_MAX (L2b dies)
//   liftcrane  — key the cap open to LIFT_DEPTH_MAX everywhere (cap honesty)
//   pinoff     — snap the pin to its target every tick (L5 jitter returns)
//   pinfrozen  — freeze the pin against travel outward (target never reached)
// Each rule must turn this check RED; the child exits 0 when it does.
// The final clamp inside place() is deliberately NOT in the roster: measured
// here, rise+lift already stand CAM_MARGIN over every pose's exact column —
// that clamp is insurance for the browser-only paths (lerp candidates, shake),
// which the clampgut row's family covers from the last-word side.

import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { parkHeight, BOUND, SECRET, RAILS, railAt, railClosest } from '../src/games/GrindCity/park.js'
import { botPad, makeBot } from '../src/games/GrindCity/planner.js'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const dt = 1 / 60
let fails = 0
const ok = (name, cond, extra = '') => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
    if (!cond) fails++
}

// ── #4369 item 7: the mutant roster — camrig law kills, made permanent ─────
const CAM_REL = '../src/games/GrindCity/camrig.js'
const SELF = fileURLToPath(import.meta.url)
const MUTI = process.argv.indexOf('--mutate')
const MUT = MUTI > -1 ? process.argv[MUTI + 1] : null
const MUTS = {
    clampgut: [['clamp(pos) {\n            const g', 'clamp(pos) {\n            return //']],
    railzero: [['export const CAM_RAIL_R = 0.45', 'export const CAM_RAIL_R = 0']],
    railclear: [['&& railProximity(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t).d >= CAM_RAIL_R', '']],
    railpush: [['if (h.d < CAM_RAIL_R && pos.y < h.y + CAM_RAIL_R) pos.y = h.y + CAM_RAIL_R', ';']],
    riseflat: [['pos.y = Math.max(pos.y, floor + CAM_MARGIN)', ';']],
    liftsnap: [['lift += Math.max(-maxStep, Math.min(maxStep, dl))', 'lift = liftT']],
    depthflat: [['Math.min(LIFT_MAX + LIFT_DEPTH_K * depth, LIFT_DEPTH_MAX)', 'LIFT_MAX']],
    liftcrane: [['Math.min(LIFT_MAX + LIFT_DEPTH_K * depth, LIFT_DEPTH_MAX)', 'LIFT_DEPTH_MAX']],
    pinoff: [['const step = PIN_RATE * dt', 'const step = 1e9']],
    pinfrozen: [['Math.min(step, target - pin)', 'Math.min(step, 0)']],
    bankzero: [['const c = r > CAM_BANK_MAX ? CAM_BANK_MAX : r < -CAM_BANK_MAX ? -CAM_BANK_MAX : r\n    return c > CAM_BANK_DEAD || c < -CAM_BANK_DEAD ? c : 0', 'return 0']],
    bankcap: [['const c = r > CAM_BANK_MAX ? CAM_BANK_MAX : r < -CAM_BANK_MAX ? -CAM_BANK_MAX : r', 'const c = r']],
}
const RULES = Object.keys(MUTS)
if (MUTI > -1 && !MUT) {
    let died = 0
    for (const rule of RULES) {
        const res = spawnSync(process.execPath, [SELF, '--mutate', rule], { encoding: 'utf8' })
        if (res.status === 0) { died++; console.log(`mutant dies: ${rule}`) }
        else console.log(`mutant SURVIVES: ${rule} — ${res.stdout ? 'check stayed green' : 'child crashed'}\n${(res.stdout || res.stderr || '').split('\n').filter((l) => l.startsWith('FAIL')).slice(0, 2).join('\n')}`)
    }
    console.log(died === RULES.length ? `ALL MUTANTS CAUGHT (${died}/${RULES.length})` : `${died}/${RULES.length} mutants caught`)
    process.exit(died === RULES.length ? 0 : 1)
}
const camUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64')
const CAM = await (async () => {
    if (!MUT) return import(new URL(CAM_REL, import.meta.url).href)
    const table = MUTS[MUT]
    if (!table) { console.error(`unknown mutant ${MUT}`); process.exit(2) }
    let src = readFileSync(fileURLToPath(new URL(CAM_REL, import.meta.url)), 'utf8')
    for (const [a, b] of table) {
        if (!src.includes(a)) { console.error(`mutant ${MUT}: anchor not found`); process.exit(2) }
        src = src.replace(a, b)
    }
    const abs = (p) => new URL(`../src/games/GrindCity/${p}`, import.meta.url).href
    src = src.replace(/from '\.\/park\.js'/g, `from '${abs('park.js')}'`)
        .replace(/from '\.\/sim\.js'/g, `from '${abs('sim.js')}'`)
    return import(camUrl(src))
})()
const { makeCamRig, camPose, camClearance, camPinch, LIFT_RATE, LIFT_MAX, LIFT_DEPTH_K, LIFT_DEPTH_MAX, CAM_MARGIN, CAM_FLOOR_MARGIN, CAM_MIN_D, CAM_PIN_SNAP, PIN_RATE, CAM_RAIL_R, SHAKE_KEEP, FOV_PIN, camBank, CAM_BANK_GAIN, CAM_BANK_MAX } = CAM

// Independent physical bound for L4 (never reads CAM_RAIL_R, so a mutated
// radius can't make its own row trivially true): bar 0.055 + near plane 0.1 +
// bail shake 0.25. The exported radius must respect this AND carry slack.
const RAIL_KEEP_MIN = 0.055 + 0.1 + 0.25

// The exact per-frame path index.jsx runs after its lerp: resolve the
// smoothed candidate against the park, then the post-shake clamp.
function frame(rig, st, mode) {
    const ideal = camPose(st, { mode, attract: false })
    const p = { x: ideal.pos.x, y: ideal.pos.y, z: ideal.pos.z }
    const r = rig.place(p, { x: st.x, y: st.y + 0.9, z: st.z }, dt)
    const pre = { x: p.x, y: p.y, z: p.z }
    rig.clamp(p)
    return { p, pre, ideal, clear: camClearance(p.x, p.y, p.z), ...r }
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

// Highest ground along skater→point, measured on the check's OWN samples
// (#4369 L2: independent re-derivation of the rise law's floor).
const lineFloor = (sk, p, n = 16) => {
    let floor = -Infinity
    for (let i = 0; i <= n; i++) {
        const t = i / n
        floor = Math.max(floor, parkHeight(sk.x + (p.x - sk.x) * t, sk.z + (p.z - sk.z) * t))
    }
    return floor
}

// ── boot + determinism smoke ───────────────────────────────────────────────
{
    const s = makeGame(1, 'run'); s.phase = 'play'
    const rig = makeCamRig()
    let bad = 0, minC = Infinity
    for (let t = 0; t < 60; t++) {
        step(s, { left: false, right: false, up: false, down: false, a: false, b: false })
        const f = frame(rig, stateOf(s), 'chase')
        if (f.clear < -1e-9) bad++
        if (f.clear < minC) minC = f.clear
    }
    ok('the game boots and the rig drives 60 clean ticks', bad === 0, `min clear ${minC.toFixed(2)} m`)
}

// ── L1/L2b/L5 over the WITNESS line (the same bot grindcheck scores the win by) ──
{
    const s = makeGame(7, 'run'); s.phase = 'play'
    const bot = makeBot()
    const rig = makeCamRig()
    const witness = []
    let bad = 0, minC = Infinity, minAt = -1, tumble = 0
    let worst = null
    let minRail = Infinity, railAt_ = -1, railId = ''
    let minLiftOverCap = 0, capViol = '', maxPinch = 0
    let jitterBad = 0, worstJit = 0, deepDepth = 0, maxLift = 0
    let preBad = 0, railBlockFrames = 0, railSoloBad = 0
    let prev = null
    for (let t = 1; t <= 1800; t++) {
        const st = stateOf(s)
        step(s, botPad(st, bot))
        const q = stateOf(s)
        witness.push(q)
        const f = frame(rig, q, modeOf(q))
        if (q.phase === 'tumble') tumble++
        if (f.clear < -1e-9) { bad++; if (!worst) worst = `t=${t} clear=${f.clear.toFixed(2)} at ${f.p.x.toFixed(1)},${f.p.z.toFixed(1)}` }
        if (f.clear < minC) { minC = f.clear; minAt = t }
        const rp = railNear(f.p)
        if (rp.d < minRail) { minRail = rp.d; railAt_ = t; railId = rp.id }
        // Placement law: place() alone (before the clamp last-word) already
        // stands CAM_MARGIN over its own column — the clamp is insurance, not
        // the mechanism. And a rail crossing the ENDPOINT of a ground-clean
        // line blocks the rig by itself (walk teeth for L4).
        if (f.d > CAM_MIN_D) {
            if (f.pre.y < parkHeight(f.pre.x, f.pre.z) + CAM_MARGIN - 1e-9) preBad++
            const rI = railNear(f.ideal.pos)
            if (rI.d < CAM_RAIL_R && f.ideal.pos.y - parkHeight(f.ideal.pos.x, f.ideal.pos.z) >= CAM_MARGIN) {
                railBlockFrames++
                if (!f.blocked) railSoloBad++
            }
        }
        // L2b — independent rim depth: highest ground skater→IDEAL minus body.
        const sk = { x: q.x, y: q.y + 0.9, z: q.z }
        const depth = Math.max(0, lineFloor(sk, f.ideal.pos) - sk.y)
        if (f.blocked) {
            const cap = Math.min(LIFT_MAX + LIFT_DEPTH_K * depth, LIFT_DEPTH_MAX)
            if (f.lift > cap + 1e-6 && !capViol) capViol = `t=${t} lift ${f.lift.toFixed(2)} > cap ${cap.toFixed(2)} (depth ${depth.toFixed(1)})`
            if (depth > deepDepth) deepDepth = depth
            if (f.lift > maxLift) maxLift = f.lift
            minLiftOverCap = Math.max(minLiftOverCap, f.lift - LIFT_MAX)
        }
        // L5 — pin jitter + bounds. Snap windows (pose jumps > CAM_PIN_SNAP,
        // i.e. a cut/mode switch) are exempt; everything in between eases.
        // The budget carries the line's own motion: the pin may travel with d
        // plus its own PIN_RATE share (a tumble pose shift is not a jitter).
        if (prev && prev.d > CAM_MIN_D && f.d > CAM_MIN_D && Math.abs(f.d - prev.d) <= CAM_PIN_SNAP) {
            const jit = Math.abs(f.s - prev.s)
            const budget = PIN_RATE * dt * 1.05 + Math.abs(f.d - prev.d)
            if (jit > budget) jitterBad++
            if (jit > worstJit) worstJit = jit
        }
        if (f.d > CAM_MIN_D && (f.s < CAM_MIN_D - 1e-6 || f.s > f.d + 1e-6)) jitterBad++
        maxPinch = Math.max(maxPinch, camPinch(f))
        prev = { s: f.s, d: f.d }
    }
    const end = stateOf(s)
    ok('#4316 the witness line rides 1800 ticks with the camera NEVER under the park',
        bad === 0, `min clear ${minC.toFixed(2)} m @t${minAt}${worst ? ' FIRST: ' + worst : ''} letters=${Object.keys(end.letters).length}/5 bails=${end.stats ? 0 : 0}`)
    ok('#4343 L4 the witness line keeps CAM_RAIL_R off every rail axis',
        minRail >= CAM_RAIL_R - 1e-9 && minRail >= RAIL_KEEP_MIN - 1e-9, `min ${minRail.toFixed(2)} m (${railId}) @t${railAt_} — physical keep-off ${RAIL_KEEP_MIN.toFixed(3)} ≤ ${CAM_RAIL_R}`)
    ok('…and the witness line really rode the park (letters prove the transitions)',
        Object.keys(end.letters).length >= 4, `${Object.keys(end.letters).length}/5 letters`)
    ok('#4369 L2b deep-pit framing: the bowl lifts the shot PAST the flat-ground cap',
        !capViol && maxLift > LIFT_MAX + 0.05 && deepDepth > 1.0, `max lift ${maxLift.toFixed(2)} m (flat cap ${LIFT_MAX}), deepest rim ${deepDepth.toFixed(1)} m above the body${capViol ? ' VIOLATION ' + capViol : ''}`)
    ok('#4369 L2b honesty: the depth lift stays inside its derived cap every tick',
        minLiftOverCap <= Math.min(LIFT_DEPTH_MAX, LIFT_MAX + LIFT_DEPTH_K * deepDepth) + 1e-9, `over-flat by at most ${minLiftOverCap.toFixed(2)} m ≤ LIFT_DEPTH_MAX ${LIFT_DEPTH_MAX}`)
    ok('#4369 L5 the pin eases — no radial jitter outside cut windows, and it stays on its line',
        jitterBad === 0, `worst Δpin ${(worstJit * 60).toFixed(2)} m/s vs PIN_RATE ${PIN_RATE} m/s, ${jitterBad} violations`)
    ok('#4369 L5/item 6 the line really pins somewhere (non-vacuous) and the pinch is a clean 0..1',
        maxPinch > 0.05 && maxPinch <= 1, `max pinch ${maxPinch.toFixed(2)} → FOV +${(FOV_PIN * maxPinch).toFixed(1)}° at the pin`)
    ok('#4316 L1 placement law: place() output stands CAM_MARGIN over its exact column, always',
        preBad === 0, `${preBad} pre-clamp dips below ${CAM_MARGIN} m on the witness`)
    ok('#4343 L4 a rail blocks alone: endpoint in the tube over clean ground ⇒ the rig sees the block',
        railSoloBad === 0 && railBlockFrames > 0, `${railSoloBad} missed blocks over ${railBlockFrames} rail-alone-blocked frames`)
}

// ── L5 growth obligations: whenever the pin wants to travel outward, it does
// at PIN_RATE — a frozen pin (never reaching its target) gets named (item 3) ─
{
    const s = makeGame(7, 'run'); s.phase = 'play'
    const bot = makeBot()
    const rig = makeCamRig()
    const obligations = []   // { by, need, why }
    let frozen = 0
    for (let t = 1; t <= 1800; t++) {
        const st = stateOf(s)
        step(s, botPad(st, bot))
        const q = stateOf(s)
        const f = frame(rig, q, modeOf(q))
        for (let i = obligations.length - 1; i >= 0; i--) {
            const o = obligations[i]
            if (o.blocked !== f.blocked) { obligations.splice(i, 1); continue }   // state flipped: target reset
            if (t >= o.by) {
                // only a real failure if the target itself is still reachable
                if (f.s < o.need - 1e-6 && f.d >= o.need - 1e-6) frozen++
                obligations.splice(i, 1)
            }
        }
        if (f.d > CAM_MIN_D) {
            const target = f.blocked ? f.s : f.d   // when blocked, s IS the placed pin
            const want = Math.min(f.d, Math.max(f.s, target))
            if (want > f.s + 0.5) obligations.push({ by: t + 12, need: f.s + PIN_RATE * dt * 6, blocked: f.blocked })
        }
    }
    ok('#4369 L5 the pin always reaches for its target at PIN_RATE (no frozen rig)',
        frozen === 0, `${frozen} unmet growth obligations`)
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
            const f = frame(rig, st, modeOf(st))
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

// ── #4369 item 5: the REPLAY cam rides the witness line — through the pipe
// and both bowls — with the replay-mode offsets (back 3.4 / side 0.9), the
// same collision pass, zero frames under, rails clear, deep shapes covered ──
{
    const rig = makeCamRig()
    let bad = 0, minC = Infinity, minRail = Infinity, deep = 0, maxPinch = 0, minFloorSeen = Infinity
    const witness = []
    {
        const s = makeGame(7, 'run'); s.phase = 'play'
        const bot = makeBot()
        for (let t = 1; t <= 1800; t++) {
            const st = stateOf(s)
            step(s, botPad(st, bot))
            witness.push(stateOf(s))
        }
    }
    for (const q of witness) {
        const f = frame(rig, q, 'replay')
        if (f.clear < -1e-9) bad++
        if (f.clear < minC) minC = f.clear
        const rp = railNear(f.p)
        if (rp.d < minRail) minRail = rp.d
        const gh = parkHeight(q.x, q.z)
        if (gh < minFloorSeen) minFloorSeen = gh
        if (gh < -2.5) deep++
        maxPinch = Math.max(maxPinch, camPinch(f))
    }
    ok('#4369 item 5 the REPLAY cam rides the whole witness line clear (offsets take the collision pass too)',
        bad === 0 && minRail >= RAIL_KEEP_MIN - 1e-9, `min clear ${minC.toFixed(2)} m, min rail ${minRail.toFixed(2)} m over ${witness.length} replay poses`)
    ok('#4369 item 5 the replay ride really presented pipe/bowl shapes (the proof is non-vacuous)',
        minFloorSeen < -2.5 && deep > 30, `deepest skater ground ${minFloorSeen.toFixed(2)} m, ${deep} ticks below −2.5 m, max pinch ${maxPinch.toFixed(2)}`)
    // replay offsets differ from chase (the mode is really read): tighter,
    // lower, and three-quarter (a lateral offset chase never has)
    const g = { x: 5, y: parkHeight(5, 2), z: 2, heading: Math.PI / 2, speed: 6, phase: 'play', air: false, vy: 0, airRise: 0 }
    const rp = camPose(g, { mode: 'replay' }), cp = camPose(g, { mode: 'chase' })
    const dr = Math.hypot(rp.pos.x - g.x, rp.pos.z - g.z), dc = Math.hypot(cp.pos.x - g.x, cp.pos.z - g.z)
    ok('#4369 item 5 the replay pose is its own framing (tighter + lower than chase, on a three-quarter angle)',
        dr < dc && rp.pos.y - g.y < cp.pos.y - g.y && Math.abs(rp.pos.x - g.x) >= 0.8 && Math.abs(cp.pos.x - g.x) < 0.1,
        `replay ${dr.toFixed(1)} m/${(rp.pos.y - g.y).toFixed(2)} m/lateral ${(rp.pos.x - g.x).toFixed(2)} vs chase ${dc.toFixed(1)} m/${(cp.pos.y - g.y).toFixed(2)} m`)
}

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
                const f = frame(rig, st, mode)
                ticks++
                if (f.clear < -1e-9) bad++
                if (f.clear < minC) { minC = f.clear; minWhere = `${ft.x},${ft.z} h${h} ${mode} t${t}` }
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

// ── #4369 L2 law: while pinned, the camera clears the highest ground on the
// FULL skater→ideal line (the rim it could no longer see through) ────────────
{
    const s = makeGame(7, 'run'); s.phase = 'play'
    const bot = makeBot()
    const rig = makeCamRig()
    let viol = 0, minMargin = Infinity, where = ''
    for (let t = 1; t <= 1800; t++) {
        const st = stateOf(s)
        step(s, botPad(st, bot))
        const q = stateOf(s)
        const f = frame(rig, q, modeOf(q))
        if (!f.blocked) continue
        const sk = { x: q.x, y: q.y + 0.9, z: q.z }
        const floor = lineFloor(sk, f.ideal.pos)
        const margin = f.p.y - floor - CAM_MARGIN
        if (margin < minMargin) { minMargin = margin; where = `t=${t}` }
        if (margin < -1e-6) viol++
    }
    ok('#4316 L2 every pinned frame clears the highest ground on the ideal line (+MARGIN), eased lift on top',
        viol === 0, `worst margin ${minMargin.toFixed(2)} m ${where}`)
}

// ── clamp is the last word (shake cannot push the body under) ───────────────
{
    const rig = makeCamRig()
    const p = { x: 38, z: -7, y: parkHeight(38, -7) - 0.4 }
    rig.clamp(p)
    ok('post-shake clamp pulls a buried camera back over the surface',
        camClearance(p.x, p.y, p.z) >= -1e-9, `bowl-floor centre lifted to clear ${camClearance(p.x, p.y, p.z).toFixed(2)} m`)
    // #4369 item 4: the floor is CAM_MARGIN − SHAKE_KEEP, and SHAKE_KEEP must
    // cover the vertical shake index.jsx can apply (camShake ≤1 × 0.5 × ±0.5).
    ok('#4369 item 4 the clamp keeps a shake budget: floor = MARGIN−SHAKE_KEEP, budget ≥ max vertical shake',
        Math.abs(CAM_MARGIN - CAM_FLOOR_MARGIN - SHAKE_KEEP) < 1e-9 && SHAKE_KEEP >= 0.25 && CAM_FLOOR_MARGIN > 0.1,
        `floor margin ${CAM_FLOOR_MARGIN.toFixed(2)} m, shake budget ${SHAKE_KEEP} ≥ 0.25 (camShake 1 × 0.5 × 0.5), near plane 0.1 stays clear`)
    // a camera the shake dipped just below MARGIN must survive the clamp UNlifted
    const q = { x: 40, z: -7 }
    q.y = parkHeight(q.x, q.z) + CAM_MARGIN - 0.2
    const before = q.y
    rig.clamp(q)
    ok('#4369 item 4 a shake dip inside the budget survives the clamp (vertical jitter lives at the floor)',
        Math.abs(q.y - before) < 1e-9, `dip −0.20 m at the bowl floor untouched (floor ${CAM_FLOOR_MARGIN.toFixed(2)})`)
}

// ── constant pins: #4369 knobs, derived from physics not vibes ──────────────
ok('#4369 pins: rail keep-off ≥ bar+near+shake (+slack), depth cap sane, FOV real',
    CAM_RAIL_R >= RAIL_KEEP_MIN + 0.04 && LIFT_DEPTH_MAX > LIFT_MAX && LIFT_DEPTH_MAX <= 1.8 && FOV_PIN >= 8 && LIFT_DEPTH_K > 0 && LIFT_DEPTH_K <= 0.4 && PIN_RATE > 0 && CAM_PIN_SNAP >= 1.5,
    `rail ${CAM_RAIL_R} ≥ ${(RAIL_KEEP_MIN + 0.04).toFixed(3)}, depth cap ${LIFT_DEPTH_MAX} over flat ${LIFT_MAX} @K=${LIFT_DEPTH_K}, FOV +${FOV_PIN}°, PIN_RATE ${PIN_RATE} m/s`)

// ── #4369 item 7's partner: rails are resolved by placement, not by clamping.
// During the ride sweep the clamp's rail push-out may fire at most twice —
// drop the rail term from the walk and it fires hundreds of times (hitch-cam).
{
    let pushEvents = 0, poses = 0
    for (const r of RAILS) {
        const len = Math.hypot(r.bx - r.ax, r.bz - r.az)
        const dir = Math.atan2(r.bz - r.az, r.bx - r.ax)
        const steps = Math.ceil(len / 0.12) + 1
        for (const hd of [dir, dir + Math.PI]) {
            const rig = makeCamRig()
            let px = r.ax, pz = r.az
            const ux = Math.cos(hd), uz = Math.sin(hd)
            for (let t = 0; t < steps; t++) {
                px += ux * 0.12; pz += uz * 0.12
                const railY = railAt(r, railClosest(r, px, pz).t).y
                const st = { x: px, y: railY + 0.06, z: pz, heading: hd, speed: 6, phase: 'play',
                    air: false, vy: 0, airRise: 0, grinding: false, manual: false, stall: false,
                    railGrab: null, airBig: false, airGrab: null }
                const ideal = camPose(st, { mode: 'chase', attract: false }).pos
                const p = { x: ideal.x, y: ideal.y, z: ideal.z }
                rig.place(p, { x: st.x, y: st.y + 0.9, z: st.z }, dt)
                const pre = p.y
                rig.clamp(p)
                poses++
                const h = railNear(pre < p.y - 1e-6 ? { x: p.x, y: pre, z: p.z } : p)
                if (p.y > pre + 1e-6 && h.d < CAM_RAIL_R) pushEvents++
            }
        }
    }
    ok('#4369 item 7 placement does the rail work: the clamp push-out is rare in a rail ride (routine push = hitch cam)',
        pushEvents <= 2, `${pushEvents} clamp rail-push events over ${poses} rail-riding poses`)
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
                    if (a.d < CAM_RAIL_R - 1e-9 || a.d < RAIL_KEEP_MIN - 1e-9) { bad++; if (!minPostWhere) minPostWhere = `${r.id} ${mode} t${t} → ${a.id} ${a.d.toFixed(2)} m` }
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
    ok('#4369 item 6 the lens reads the rig: index.jsx widens by FOV_PIN × camPinch (no side-computed pinch)',
        idx.includes('camPinch(') && idx.includes('FOV_PIN') && /FOV_PIN \* pinch/.test(idx))
    ok('#4369 item 5 the shared ?line= ride feeds the same sim path whose cams are proven above',
        idx.includes('unpackIn(sharedLine.log[') && /const CAM_FOV = \{[^}]*replay:/.test(idx))
}

// ── #3941 slice 116 L6 — the chase lens banks INTO the carve ───────────────
{
    const here116 = fileURLToPath(new URL('.', import.meta.url))
    const idx = readFileSync(here116 + '../src/games/GrindCity/index.jsx', 'utf8')
    const FULL = CAM_BANK_MAX / CAM_BANK_GAIN   // the rig lean (CARVE_LEAN 0.20) that pays the ceiling
    ok(`#3941 s116 bank ceiling: full carve (lean ${FULL.toFixed(2)}) rolls exactly CAM_BANK_MAX, gain ${CAM_BANK_GAIN}`,
        Math.abs(camBank(FULL, 'chase') - CAM_BANK_MAX) < 1e-12 && Math.abs(camBank(-FULL, 'chase') + CAM_BANK_MAX) < 1e-12,
        `bank(${FULL.toFixed(2)}) = ${camBank(FULL, 'chase').toFixed(4)} rad ≈ ${(camBank(FULL, 'chase') * 180 / Math.PI).toFixed(1)}°`)
    ok('#3941 s116 bank clamp: lean past the rig ceiling never corkscrews (cap holds both directions)',
        camBank(1.0, 'chase') === CAM_BANK_MAX && camBank(-1.0, 'chase') === -CAM_BANK_MAX)
    ok('#3941 s116 bank mirror: left is the exact negative of right at matched lean',
        camBank(0.093, 'chase') === -camBank(-0.093, 'chase'))
    ok('#3941 s116 bank monotone in lean (harder steer, more bank) across the band',
        [0.02, 0.05, 0.10, 0.15, 0.20].every((v, i, a) => i === 0 || camBank(v, 'chase') > camBank(a[i - 1], 'chase')))
    ok('#3941 s116 bank zero: parked meter / straight cruise rolls exactly 0 (clean exits)',
        camBank(0, 'chase') === 0 && camBank(-0, 'action') === 0)
    ok('#3941 s116 bank mode gate: only the riding cams roll — replay banks with the line, tour/orbit own their framing',
        camBank(FULL, 'replay') === camBank(FULL, 'action') && camBank(FULL, 'replay') === CAM_BANK_MAX && camBank(FULL, 'tour') === 0)
    ok('#3941 s116 bank ceiling ties to CARVE_LEAN 0.20 at CAM_BANK_GAIN 0.8 (CAM_BANK_MAX = gain × the rig lean)',
        Math.abs(CAM_BANK_MAX - CAM_BANK_GAIN * 0.20) < 1e-12, `gain ${CAM_BANK_GAIN} × CARVE_LEAN 0.20 = ${(CAM_BANK_GAIN * 0.20).toFixed(3)}`)
    // Single-source pins: the bank is camrig's law, index.jsx only reads it.
    ok('#3941 s116 bank single-source: index.jsx calls camBank and never re-grows its own roll math',
        idx.includes('camBank(visCarve,') && !/camBankGain|CAM_BANK_GAIN\s*[*×]/.test(idx))
    ok('#3941 s116 bank rides the SAME world-ticked visCarve the rig leans with (no second heading integrator)',
        idx.includes('camBank(visCarve, camMode)') && idx.includes('visCarve = carveLean('))
    ok('#3941 s116 bank applied as camera.up rotation about the forward axis, before lookAt (L1–L5 position untouched)',
        /camera\.up\.copy\(UPV\)\.applyQuaternion\(TMPQ\.setFromAxisAngle\(/.test(idx) && /\.sub\(camera\.position\)\.normalize\(\),\s*visBank\)/.test(idx) && /visBank[\s\S]{0,400}camera\.lookAt\(camLook\)/.test(idx))
    ok('#3941 s116 bank honest in the exposed state (the browser drive sees the roll, not just the eye)',
        /bank:\s*Math\.round\(visBank \* 1000\)/.test(idx))
}

if (MUT) {
    console.log(`\nmutant ${MUT}: ${fails ? `CAUGHT (${fails} rows red)` : 'SURVIVES — check is toothless'}`)
    process.exit(fails ? 0 : 1)
}
console.log(`\ngrindcamcheck: ${fails ? `RED — ${fails} FAILED` : 'ALL GREEN'}`)
process.exit(fails ? 1 : 0)
