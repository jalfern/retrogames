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
import { crowdKeepOff, CROWD_R, FADE_PROPS } from '../src/games/GrindCity/ambience.js' // #9078 L10 — the figure table the rig's columns come from; #10454 L11 — the corridor's column table
import { STREAMS, CHARS } from './lib/grindbaseline-streams.mjs' // #9078 — the recorded frozen streams the instance rows drive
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
// #9872 — the pin's cap clamp, one line, three mutants reach for it (the
// clamp's own gut, and the second anchor of the two cap-guts below: with the
// clamp standing they would be cut back to midCap and no longer transit).
const CLAMP_LINE = '                if (midCap < d - 1e-9 && pin > midCap) { pin = midCap; capCut = true }'
const MUTS = {
    clampgut: [['clamp(pos) {\n            const g', 'clamp(pos) {\n            return //']],
    railzero: [['export const CAM_RAIL_R = 0.45', 'export const CAM_RAIL_R = 0']],
    railclear: [['&& railProximity(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t).d >= CAM_RAIL_R', '']],
    propclear: [['&& propClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0', '']],
    // #9054 L8 — gut the walk's band term: the band-hug seats settle INSIDE the
    // street wall's face and the sight line crosses it — red.
    wallclear: [['\n                    && bandClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0', '']],
    // #9078 L9 — gut the surround/crowd cap AND the #9872 pin clamp: the
    // docks head's body escapes the far-city mass's face mid-ride (the lot
    // head's frame-01 story — ~55 ticks of pale wall — moved to the docks
    // head after the #12184 cull took the lot line's mass) and the east head's
    // lens seats in the haze bank's band — red. The clamp anchor is the #9872
    // extension: with the clamp left standing it would cut the pin back to
    // midCap and the target-gut alone would no longer transit the mass — red
    // needs both.
    masscap: [['const target = Math.min(blocked ? s : d, midCap)', 'const target = blocked ? s : d'],
        [CLAMP_LINE, '']],
    // #9078 L10 — gut the cap's crowd term: the body lands inside a figure's
    // column and stays there — red.
    crowdclear: [['const clearSC = (t) => massClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0\n                    && crowdClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t, crowd) >= 0', 'const clearSC = (t) => massClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0']],
    // #9354 — gut the band-kit half of the mid-line cap AND the #9872 pin
    // clamp: the band sign's post stands between lens and skater with a CLEAR
    // endpoint, and the body eases out past it — red (the cap's row is the
    // witness). The clamp anchor is the #9872 extension: the clamp would cut
    // the pin back to midCap (the post IS midCap's column) and the target-gut
    // alone would no longer transit the post — red needs both.
    ptcap: [['const target = Math.min(blocked ? s : d, midCap)', 'const target = Math.min(blocked ? s : d, sSC)'],
        [CLAMP_LINE, '']],
    // #9872 — gut the pin's cap clamp: the pin eases past midCap and transits
    // the figure's column band while the cap sits collapsed under it (the
    // recorded transit occlusion) — red (the transit witness below is the
    // catch: s > cap and the body seated inside the column).
    capcutgut: [[CLAMP_LINE, '']],
    // #9354 rework — RE-WIDEN the cap to the broad prop+band terms (the first
    // cut's bug): a non-band-kit column mid-line caps the body, the park leg's
    // lens is pulled in to a close-up — red (the rework row is the witness).
    capwide: [['const clearPB = (t) => bandKitClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0',
        'const clearPB = (t) => propClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0 && bandClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0']],
    railpush: [['if (h.d < CAM_RAIL_R && pos.y < h.y + CAM_RAIL_R) pos.y = h.y + CAM_RAIL_R', ';']],
    riseflat: [['pos.y = Math.max(pos.y, floor + CAM_MARGIN)', ';']],
    liftsnap: [['lift += Math.max(-maxStep, Math.min(maxStep, dl))', 'lift = liftT']],
    depthflat: [['Math.min(LIFT_MAX + LIFT_DEPTH_K * depth, LIFT_DEPTH_MAX)', 'LIFT_MAX']],
    liftcrane: [['Math.min(LIFT_MAX + LIFT_DEPTH_K * depth, LIFT_DEPTH_MAX)', 'LIFT_DEPTH_MAX']],
    pinoff: [['const step = PIN_RATE * dt', 'const step = 1e9']],
    pinfrozen: [['Math.min(step, target - pin)', 'Math.min(step, 0)']],
    // #10454 L11 — the foreground fades have teeth both ways: freeze the
    // fade-out and the opaque window measures 9 ticks on BOTH judged runs
    // (frozen-measured at 7ce453f: flat stop @t441, line stop @t334) — over
    // the bound; kill the corridor and the law passes vacuously — the
    // non-vacuity row catches that.
    fadeout: [['opac[i] = Math.max(0, opac[i] - FADE_OUT_RATE * dt)', 'opac[i] = Math.max(0, opac[i])']],
    corridordead: [['for (let a = 0; a < FADE_ANCHORS.length; a++) {', 'for (let a = 0; a < 0; a++) {']],
    bankzero: [['const c = r > CAM_BANK_MAX ? CAM_BANK_MAX : r < -CAM_BANK_MAX ? -CAM_BANK_MAX : r\n    return c > CAM_BANK_DEAD || c < -CAM_BANK_DEAD ? c : 0', 'return 0']],
    bankcap: [['const c = r > CAM_BANK_MAX ? CAM_BANK_MAX : r < -CAM_BANK_MAX ? -CAM_BANK_MAX : r', 'const c = r']],
    // #3941 slice 138 — THE RIDE LOOKS ITS SPEED
    ridejuiceflat: [['speed / RIDE_FAST', '0.5']],
    ridebackflat: [['back += RIDE_BACK * rj', 'back += 0']],
    rideleadflat: [['lead += RIDE_LEAD * rj', 'lead += 0']],
    ridebackaction: [["if (mode === 'chase') {", "if (mode !== 'replay') {"], ['back += RIDE_BACK * rj', 'back += (mode === \'action\' ? 3 : 1) * RIDE_BACK * rj']],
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
        .replace(/from '\.\/ambience\.js'/g, `from '${abs('ambience.js')}'`)
    return import(camUrl(src))
})()
const { makeCamRig, camPose, camClearance, camPinch, bandClearance, propClearance, LIFT_RATE, LIFT_MAX, LIFT_DEPTH_K, LIFT_DEPTH_MAX, CAM_MARGIN, CAM_FLOOR_MARGIN, CAM_MIN_D, CAM_PIN_SNAP, PIN_RATE, CAM_RAIL_R, SHAKE_KEEP, FOV_PIN, camBank, CAM_BANK_GAIN, CAM_BANK_MAX, rideJuice, FOV_RIDE, RIDE_BACK, RIDE_LEAD, RIDE_FAST } = CAM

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
    // #3941 slice 138 amendment — the speed-scaled cruise dolly (camPose backs off
    // with rideJuice) lifts the BOMBING cruise cam over the lip line, so a clean-
    // ground rail pinch no longer happens at full speed. The L4 rail walk still has to
    // bite, so the non-vacuity witness is re-keyed to the SAME cruise cam at a CRAWL
    // (rideJuice ≈ 0 → no back-off), run through its own fresh rig so the pin state
    // is clean. railSoloBad stays exactly as before on the real frames; only the
    // "did the sweep find a rail to block?" half moves to where the cam still pins.
    const rigCrawl = makeCamRig()
    let railBlockCrawl = 0, railSoloCrawlBad = 0, minRailCrawl = Infinity, minRailCrawlWhere = ''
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
            // slice-138 crawl witness: same cruise cam, board at a crawl (back-off
            // ≈ 0), so the lip-pinches the bombing cam now flies over still reach
            // the L4 rail walk — and place() must still flag every one of them.
            if (modeOf(q) === 'chase') {
                const fc = frame(rigCrawl, { ...q, speed: 0.4, vy: 0, air: false }, 'chase')
                if (fc.d > CAM_MIN_D) {
                    const rP = railNear(fc.p)
                    if (rP.d < minRailCrawl) { minRailCrawl = rP.d; minRailCrawlWhere = `${rP.id} @t${t}` }
                    const rC = railNear(fc.ideal.pos)
                    if (rC.d < CAM_RAIL_R && fc.ideal.pos.y - parkHeight(fc.ideal.pos.x, fc.ideal.pos.z) >= CAM_MARGIN) {
                        railBlockCrawl++
                        if (!fc.blocked) railSoloCrawlBad++
                    }
                }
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
        // #9872: a cap CUT is a cut class too — the clamp drops the pin to
        // midCap in one tick when a column caps the line; that jump is the
        // law, not jitter, and is exempt the way a CAM_PIN_SNAP pose jump is.
        if (prev && prev.d > CAM_MIN_D && f.d > CAM_MIN_D && Math.abs(f.d - prev.d) <= CAM_PIN_SNAP && !f.capCut) {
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
    ok('#3941 s138 the CRAWL cruise keeps CAM_RAIL_R off every rail too (slice-138 amendment: the bomb cam now flies over the lip, so the rail push-out is proven to still bite at the low cruise where it lives)',
        minRailCrawl >= CAM_RAIL_R - 1e-9, `crawl min ${minRailCrawl.toFixed(2)} m (${minRailCrawlWhere}) ≥ ${CAM_RAIL_R}`)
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
    ok('#4343 L4 a rail blocks alone: endpoint in the tube over clean ground ⇒ the rig sees the block (slice-138: at a BOMB the cruise cam flies over the lip — railSoloBad stays 0 there; the non-vacuity bite rides the crawl cruise where the cam still pins)',
        railSoloBad === 0 && railSoloCrawlBad === 0 && railBlockCrawl > 0, `${railSoloBad}+${railSoloCrawlBad} missed blocks over ${railBlockFrames} bomb / ${railBlockCrawl} crawl rail-alone-blocked frames`)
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
                // only a real failure if the target itself is still reachable —
                // endpoint AND the mid-line cap must both still want the growth
                // (#9354: a cap that dropped below the need holds the pin by
                // design, not by a frozen rig)
                if (f.s < o.need - 1e-6 && f.d >= o.need - 1e-6 && f.cap >= o.need - 1e-6) frozen++
                obligations.splice(i, 1)
            }
        }
        if (f.d > CAM_MIN_D) {
            // #9354: the mid-line cap (mass/crowd/prop/band) caps the target even
            // when the endpoint is clear — the model must carry it or a capped
            // pin reads as frozen against the bare endpoint.
            const target = f.blocked ? f.s : Math.min(f.d, f.cap)   // when blocked, s IS the placed pin
            const want = Math.min(f.d, Math.max(f.s, target))
            if (want > f.s + 0.5) obligations.push({ by: t + 12, need: f.s + PIN_RATE * dt * 6, blocked: f.blocked, cap: f.cap })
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
    // #8793: and over a RAIL — placement resolves the ring at the landing
    // (the East's composition rides on it), but the shake budget can still dip
    // the body under a ring AFTER place: the clamp's rail push is the last
    // word that puts it back over the axis. This is the row railpush dies on
    // (drop the clamp's push and the dipped body stays under the tube).
    const rpRail = RAILS.find((r) => r.id === 'roof2')
    const rpMid = railAt(rpRail, 0.5)
    const rp = { x: rpMid.x, z: rpMid.z, y: rpMid.y + CAM_RAIL_R - SHAKE_KEEP }
    rig.clamp(rp)
    ok('#8793 the clamp is the last word over a rail too — a shake dip under the ring (−SHAKE_KEEP at the landing\'s own edge) is lifted back over the axis (placement resolves the landing; shake still bites, and the post-shake guard still answers)',
        railNear(rp).d >= CAM_RAIL_R - 1e-9, `dip lifted to ${railNear(rp).d.toFixed(2)} m over ${rpRail.id} (ring ${CAM_RAIL_R}, shake budget ${SHAKE_KEEP})`)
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
                // slice-138: ride each rail at a BOMB (6 m/s, the cruise cam opens up
                // and flies over the lip) AND a CRAWL (1.2 m/s, juice ≈ 0, the cam hugs
                // the line) — so the sweep keeps proving bomb clearance AND still forces
                // the rail push-out at the low/pinned cruise (railpush stays non-vacuous).
                for (const spd of [6, 0]) {
                const rig = makeCamRig()
                let px = r.ax, pz = r.az
                const ux = Math.cos(hd), uz = Math.sin(hd)
                for (let t = 0; t < steps; t++) {
                    px += ux * 0.12; pz += uz * 0.12
                    const railY = railAt(r, railClosest(r, px, pz).t).y
                    const st = { x: px, y: railY + 0.06, z: pz, heading: hd, speed: spd, phase: 'play',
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
    }
    ok(`#4343 L4 ride sweep: ${RAILS.length} rails × both directions × chase/action/replay × bomb/crawl (${ticks} poses) — the cam body never enters a rail tube, and stays over the ground`,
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

// ── #3941 slice 138 — THE RIDE LOOKS ITS SPEED (the cruise rig reads live speed) ─
{
    const here138 = fileURLToPath(new URL('.', import.meta.url))
    const camSrc = readFileSync(here138 + '../src/games/GrindCity/camrig.js', 'utf8')
    const idxSrc = readFileSync(here138 + '../src/games/GrindCity/index.jsx', 'utf8')
    const simSrc138 = readFileSync(here138 + '../src/games/GrindCity/sim.js', 'utf8')
    const MAXV = 14.0   // sim's ground ceiling (literal, so this law reads nothing mutable) — #8520 raised sim's MAXV 11.5 → 14.0 and RIDE_FAST 8.5 → 11.5; this literal tracks sim's ceiling by hand (#8793: left at 11.5 it red'd the gauge pin on main — RIDE_FAST 11.5 < 11.5 is false)

    // L1 — the gauge: rideJuice maps speed → 0..1, clamped, monotonic, saturating
    // BELOW MAXV so the whole playable span varies; the three tells are exported and
    // positive. A flat gauge (ridejuiceflat) dies here.
    ok('#3941 s138 the gauge is honest — rideJuice clamps 0..1, is monotonic in speed, saturates at RIDE_FAST, and RIDE_FAST sits below MAXV (the whole playable span varies, not just the ceiling); RIDE_BACK/RIDE_LEAD/FOV_RIDE exported positive',
        RIDE_FAST > 0 && RIDE_FAST < MAXV && FOV_RIDE > 0 && RIDE_BACK > 0 && RIDE_LEAD > 0
        && rideJuice(0) === 0 && rideJuice(RIDE_FAST) === 1 && rideJuice(RIDE_FAST * 3) === 1
        && rideJuice(RIDE_FAST * 0.5) > 0 && rideJuice(RIDE_FAST * 0.5) < 1
        && [0, 2, 4, 6, 8, RIDE_FAST].every((v, i, a) => i === 0 || rideJuice(v) > rideJuice(a[i - 1])))

    // L2 — source honesty of the gauge: rideJuice reads ONLY its speed argument and
    // the export (never the sim); it is a pure map. The cruise tell consumes nothing.
    ok('#3941 s138 the gauge is pure — rideJuice is a one-line clamp off its argument, camrig imports nothing from sim but the parabola constant G (no speed feedback, no sim state read)',
        /export const rideJuice = \(speed\) => Math\.max\(0, Math\.min\(1, speed \/ RIDE_FAST\)\)/.test(camSrc)
        && !/import \{[^}]*\bstateOf\b/.test(camSrc)
        && /import \{ G \} from '\.\/sim\.js'/.test(camSrc)
        && !/s\.speed\s*=/.test(camSrc))

    // L3 — the dolly drives (read = commit): at a fixed heading/spot the chase cam's
    // back-off distance grows strictly with speed and saturates at RIDE_FAST, and the
    // look leads out with it (framing holds). Mutants ridebackflat / rideleadflat die.
    const backAt = (speed, mode) => {
        const st = { x: 0, y: 0.9, z: 0, heading: 0, speed, phase: 'play', air: false, vy: 0, airRise: 0, grinding: false, manual: false, stall: false, railGrab: null, airBig: false, airGrab: null }
        const p = camPose(st, { mode, attract: false }).pos   // heading 0 ⇒ pos.x = -back
        return -p.x
    }
    const leadAt = (speed, mode) => {
        const st = { x: 0, y: 0.9, z: 0, heading: 0, speed, phase: 'play', air: false, vy: 0, airRise: 0, grinding: false, manual: false, stall: false, railGrab: null, airBig: false, airGrab: null }
        const l = camPose(st, { mode, attract: false }).look   // heading 0 ⇒ look.x = lead
        return l.x
    }
    ok('#3941 s138 the cruise dolly drives with speed — chase back distance rises strictly across 0..RIDE_FAST (≈ +RIDE_BACK at full juice), saturates above it, and the look leads out so the skater keeps their place',
        [0, 2, 4, 6, 8, RIDE_FAST].every((v, i, a) => i === 0 || backAt(v, 'chase') > backAt(a[i - 1], 'chase'))
        && Math.abs(backAt(RIDE_FAST, 'chase') - backAt(RIDE_FAST * 3, 'chase')) < 1e-9
        && Math.abs(backAt(RIDE_FAST, 'chase') - (backAt(0, 'chase') + RIDE_BACK)) < 1e-9
        && Math.abs(leadAt(RIDE_FAST, 'chase') - (leadAt(0, 'chase') + RIDE_LEAD)) < 1e-9)

    // L4 — mode gate: only the cruise cams open. The close trick cam (action) and the
    // review cam (replay) keep their fixed framing at any speed. ridebackaction dies.
    ok('#3941 s138 mode gate — action/replay keep fixed framing (back distance identical crawling vs bombing); only chase dollies out',
        Math.abs(backAt(0, 'action') - backAt(RIDE_FAST, 'action')) < 1e-9
        && Math.abs(backAt(0, 'replay') - backAt(RIDE_FAST, 'replay')) < 1e-9
        && backAt(RIDE_FAST, 'chase') > backAt(0, 'chase') + 1e-6)

    // L5 — the lens wires to the same gauge: index.jsx widens by FOV_RIDE × rideJuice
    // of the LIVE speed (read = commit), gated to the chase cam, and never re-grows a
    // private juice. Single-source pin (mirrors the #4369 item-6 pinch law — structural,
    // no runtime mutant: the driven bite is L3, which fails if the gauge is flat).
    ok('#3941 s138 the lens reads the same gauge — index.jsx adds FOV_RIDE · rideJuice(vst.speed) to the chase fov (never for replay/orbit) and imports it from camrig rather than recomputing juice',
        idxSrc.includes('FOV_RIDE * rideJuice(vst.speed)')
        && /camMode === 'chase' \? FOV_RIDE \* rideJuice\(vst\.speed\) : 0/.test(idxSrc)
        && /import \{[^}]*FOV_RIDE[^}]*rideJuice[^}]*\} from '\.\/camrig\.js'/.test(idxSrc)
        && !/const rideJuice|FOV_RIDE\s*\*/.test(idxSrc.replace(/FOV_RIDE \* rideJuice\(vst\.speed\)/g, '')))

    // L6 — the tell grants nothing in the physics: the sim is untouched (RUN_V stays
    // 12, no rideJuice/RIDE_* anywhere in sim.js — the camera reflects speed, it does
    // not make it).
    ok('#3941 s138 honest by construction — sim.js mentions no rideJuice/FOV_RIDE/RIDE_BACK/RIDE_LEAD/RIDE_FAST and RUN_V stays 12 (the whole tell is presentation off committed speed)',
        !/rideJuice|FOV_RIDE|RIDE_BACK|RIDE_LEAD|RIDE_FAST/.test(simSrc138)
        && /export const RUN_V = 12\b/.test(simSrc138))
}

// ── #9001 L7 prop keep-off — the witness that kills propclear ───────────────
// INDEPENDENT measurement (own column maths over ambience's PROP_COLLIDERS, so
// the law can't pass by sharing a bug with camrig's propClearance) + a synthetic
// teeth block: a body placed inside a prop column on an otherwise-clean line
// MUST come back blocked and placed OUTSIDE the keep-off. Gut the walk's prop
// term (propclear) and every clean-line tooth goes unblocked — red.
{
    const AMB = await import('../src/games/GrindCity/ambience.js')
    const props = AMB.PROP_COLLIDERS
    const propNear = (p) => {
        let best = Infinity
        for (const c of props) {
            const ay = p.y < c.y0 ? c.y0 : p.y > c.y1 ? c.y1 : p.y
            const m = Math.hypot(p.x - c.x, p.y - ay, p.z - c.z) - c.r
            if (m < best) best = m
        }
        return best
    }
    ok('#9001 L7 the collider table is the kit own placements (non-vacuous: props exist)',
        props.length >= 20 && props.every((c) => c.r > 0 && c.y1 > c.y0),
        `${props.length} keep-off columns from STREETLINE_KIT + LOT_KIT`)
    // Teeth: for each prop, stand the skater 3 m west on its own ground and put
    // the candidate INSIDE the column (1.4 m above the prop's ground). The line
    // crosses the column; only the prop term can block it when ground+rails are
    // clean — so blocked MUST be true, and the placed body MUST land outside the
    // prop ITSELF. The padded keep-off (footprint + CAM_PROP_SLACK) may be grazed
    // by at most the slack at the CAM_MIN_D strip edge (a wide prop closer than
    // CAM_MIN_D + slack to the skater) — that margin is reported, never asserted:
    // the lens keeps its air off the physical prop, which is the player law.
    let teeth = 0, unblocked = 0, physInside = 0, worstSlack = 0, worst = ''
    for (const c of props) {
        const skx = c.x - 3, skz = c.z
        const g = parkHeight(skx, skz)
        const gc = parkHeight(c.x, c.z)
        const sk = { x: skx, y: g + 0.9, z: skz }
        const pos = { x: c.x, y: gc + 1.4, z: c.z }
        // is the line otherwise clean (ground + rails)? if not, the row proves
        // nothing about the prop term — skip it rather than fake a tooth.
        let otherClean = true
        for (let i = 0; i <= 12 && otherClean; i++) {
            const t = (i / 12) * 3
            const px = skx + t, py = g + 0.9 + ((gc + 1.4) - (g + 0.9)) * (t / 3), pz = skz
            if (py < parkHeight(px, pz) + CAM_MARGIN - 1e-9) otherClean = false
            else if (railNear({ x: px, y: py, z: pz }).d < CAM_RAIL_R) otherClean = false
        }
        if (!otherClean) continue
        const rig = makeCamRig()
        const ev = rig.place(pos, sk, dt)
        if (!ev.blocked) { unblocked++; if (!worst) worst = `${c.kind}@${c.x},${c.z}` }
        // independent physical measurement: distance to the column minus the
        // bare footprint (camrig's slack is padded into c.r by ambience.js)
        let phys = Infinity
        for (const pc of props) {
            const ay = pos.y < pc.y0 ? pc.y0 : pos.y > pc.y1 ? pc.y1 : pos.y
            const m = Math.hypot(pos.x - pc.x, pos.y - ay, pos.z - pc.z) - (pc.r - AMB.CAM_PROP_SLACK)
            if (m < phys) phys = m
        }
        if (phys < -1e-9) physInside++
        const slackEaten = Math.max(0, -propNear(pos))
        if (slackEaten > worstSlack) worstSlack = slackEaten
        teeth++
    }
    ok('#9001 L7 a prop on the sight line blocks alone (endpoint in the column over clean ground ⇒ the rig sees it) and the placed body lands OUTSIDE the prop itself',
        teeth > 0 && unblocked === 0 && physInside === 0,
        `${teeth} clean-line teeth, ${unblocked} unblocked${worst ? ` (first: ${worst})` : ''}, ${physInside} placed inside the physical prop, worst keep-off slack grazed ${worstSlack.toFixed(2)} m ≤ ${AMB.CAM_PROP_SLACK}`)
}

// ── #9054 L8 band-hug — the witness that kills wallclear ────────────────────
// INDEPENDENT measurement (own oriented-slab + column maths over the RAW kit —
// SHOPFRONTS / ROAD_LAMPS / STREET_KIT — so the law can't pass by sharing a bug
// with camrig's bandClearance or ambience's BAND_COLLIDERS). Seats: band-hug
// positions on the line's band-facing legs — the v0 win line's far point
// (-27.2,-28.2, bearing -2.34 rad) and the north-edge leg it turns onto — the
// skater seated on the park's own outer rim (r 58, rideable ground) at cruise,
// heading BACK across the band: the played state director pass 163's play-scout
// caught on camera (frame a-ride-20 — the chase cam inside the band's dressing
// cluster, the shopfront face eating ~45% of the frame, a road lamp bisecting
// it, the skater a red sliver behind the wall's edge; the recorded pad route
// never reaches the band, so real play is the only surface). The chase dolly
// backs 7.2 m at cruise, so the ideal candidate lands INSIDE the face keep-off
// at the inward seats: the walk must stop before the face, the settled body must
// land outside the physical face, and the camera→skater sight line over the
// rig's own range (t ≥ CAM_MIN_D) must stay clear of it — the skater's
// silhouette unoccluded. Gut the walk's band term (wallclear) and the inward
// seats settle inside the face — red.
{
    const AMB = await import('../src/games/GrindCity/ambience.js')
    // The check's own physical SDF over raw dims (no slack): each shopfront an
    // oriented slab (radial dp/2, tangential w/2, its own drawn height over the
    // ground truth), road lamps and curb kit columns with the kit's drawn
    // footprints (art.js:4305-4354). Above a member's top the face is clear by
    // the vertical gap (the lens looks over low kit); inside its span the signed
    // penetration is negative.
    const FP = { tree: 1.05, bin: 0.34, bench: 0.75, hydrant: 0.14, newsbox: 0.22, planter: 0.65 }
    const TP = { tree: 3.4, bin: 0.92, bench: 0.92, hydrant: 0.69, newsbox: 1.05, planter: 1.1 }
    const faceClear = (x, y, z) => {
        let best = Infinity
        for (const s of AMB.SHOPFRONTS) {
            const cx = Math.cos(s.a) * s.r, cz = Math.sin(s.a) * s.r
            const y0 = parkHeight(cx, cz), y1 = y0 + s.h
            const ca = Math.cos(s.a), sa = Math.sin(s.a)
            const dx = x - cx, dz = z - cz
            const du = Math.abs(dx * ca + dz * sa) - s.dp / 2, dv = Math.abs(-dx * sa + dz * ca) - s.w / 2
            const d2 = Math.hypot(Math.max(du, 0), Math.max(dv, 0))
            const m = y < y0 || y > y1 ? Math.hypot(d2, y < y0 ? y0 - y : y - y1) : du <= 0 && dv <= 0 ? -Math.min(-du, -dv) : d2
            if (m < best) best = m
        }
        for (const l of AMB.ROAD_LAMPS) {
            const cx = Math.cos(l.a) * l.r, cz = Math.sin(l.a) * l.r
            const y0 = parkHeight(cx, cz), y1 = y0 + l.h
            const rad = Math.hypot(x - cx, z - cz) - 0.14
            const m = y < y0 || y > y1 ? Math.hypot(Math.max(rad, 0), y < y0 ? y0 - y : y - y1) : rad
            if (m < best) best = m
        }
        for (const k of AMB.STREET_KIT) {
            const cx = Math.cos(k.a) * k.r, cz = Math.sin(k.a) * k.r
            const s = k.s || 1, y0 = k.r < 52 ? 0.02 : 0, y1 = y0 + (TP[k.kind] || 1.5) * s
            const rad = Math.hypot(x - cx, z - cz) - (FP[k.kind] || 0.5) * s
            const m = y < y0 || y > y1 ? Math.hypot(Math.max(rad, 0), y < y0 ? y0 - y : y - y1) : rad
            if (m < best) best = m
        }
        return best
    }
    const seats = [
        { id: 'W-leg', b: -2.64, r: 58, sp: 11.5, hd: 'in' },
        { id: 'W-leg2', b: -2.54, r: 58, sp: 11.5, hd: 'in' },
        { id: 'W-north', b: -2.04, r: 58, sp: 11.5, hd: 'in' },
        { id: 'W-north2', b: -1.94, r: 58, sp: 11.5, hd: 'in' },
        { id: 'C-out', b: -2.64, r: 53, sp: 8, hd: 'out' },
        { id: 'T-tan', b: -2.3, r: 50.5, sp: 8, hd: 'tan' },
    ]
    let inside = 0, sightHit = 0, blockedIn = 0, vacuousIn = 0
    let worstIdealIn = Infinity, worstSettled = Infinity, worstSight = Infinity
    for (const s of seats) {
        const px = Math.cos(s.b) * s.r, pz = Math.sin(s.b) * s.r
        const h = s.hd === 'in' ? s.b + Math.PI : s.hd === 'out' ? s.b : s.b + Math.PI / 2
        const st = { x: px, y: parkHeight(px, pz), z: pz, heading: h, speed: s.sp, air: false, vy: 0, airRise: 0, phase: 'play', grinding: false, manual: false, stall: false, railGrab: false, airBig: false, airGrab: false }
        const rig = makeCamRig()
        let p = null, blocked = false, ideal = Infinity
        for (let t = 0; t < 40; t++) {
            const i0 = camPose(st, { mode: 'chase', attract: false })
            ideal = Math.min(ideal, bandClearance(i0.pos.x, i0.pos.y, i0.pos.z))
            p = { x: i0.pos.x, y: i0.pos.y, z: i0.pos.z }
            const ev = rig.place(p, { x: st.x, y: st.y + 0.9, z: st.z }, dt)
            if (ev.blocked) blocked = true
            rig.clamp(p)
        }
        const pc = faceClear(p.x, p.y, p.z)
        if (pc < -1e-9) inside++
        if (pc < worstSettled) worstSettled = pc
        if (ideal < worstIdealIn && s.hd === 'in') worstIdealIn = ideal
        const d = Math.hypot(p.x - st.x, p.y - st.y - 0.9, p.z - st.z)
        for (let i = 0; i <= 16; i++) {
            const f = i / 16
            if (d * f < CAM_MIN_D) continue
            const m = faceClear(st.x + (p.x - st.x) * f, st.y + 0.9 + (p.y - st.y - 0.9) * f, st.z + (p.z - st.z) * f)
            if (m < -1e-9) sightHit++
            if (m < worstSight) worstSight = m
        }
        if (s.hd === 'in') { if (ideal < 0 || blocked) blockedIn++; else vacuousIn++ }
    }
    ok('#9054 L8 the band-hug seats really hug — the ideal camera candidate lands in the face keep-off at the inward seats (non-vacuous)',
        vacuousIn === 0 && blockedIn >= 3,
        `${blockedIn}/${seats.filter((s) => s.hd === 'in').length} inward seats in-or-blocked, worst ideal keep-off ${worstIdealIn.toFixed(2)} m`)
    ok('#9054 L8 a band-hug ride keeps the sight line clear of the wall face and the settled body outside it (the skater silhouette unoccluded)',
        inside === 0 && sightHit === 0,
        `${seats.length} seats: ${inside} settled inside the face, ${sightHit} sight-line samples through it, worst settled ${worstSettled.toFixed(2)} m, worst sight ${worstSight.toFixed(2)} m`)
}

// ── #9078 L9/L10 — the map edge and the crowd join the refusal set ──────────
// The recorded heads lost the skater to the game's own backdrop. THE LOT head
// (sheet frame-01): the skater rode INSIDE a far-city mass (FAR_MASS) while
// the ideal lens sat outside it — endpoint-only blocking let the pin ease the
// body out through the mass's face over ~55 ticks of pale wall. (#12184's
// cull later filtered every ring off the skatable strip — the lot line's mass
// ride is gone; instance 1 re-grounded on the docks head, which still grazes
// a surviving mass — see the row's own note.) THE EAST head
// (sheet frame-01): the chase lens seated in the map-edge haze bank's band
// (the mist wall at r 66-68) under the deck's own slab. L9 keeps the body out
// of every surround with a cap that fires even when the endpoint is clear; L10
// keeps it out of every figure column the same way. Rows per instance, and the
// mutants (masscap, crowdclear) per law.
const padAt9078 = (i, stream = 'v5') => {
    const b = CHARS.indexOf(STREAMS[stream][i])
    const m = b < 0 ? 0 : b
    return { left: !!(m & 1), right: !!(m & 2), up: !!(m & 4), down: !!(m & 8), a: !!(m & 16), b: !!(m & 32) }
}
// Drive a recorded stream to `tick` with the rig riding every tick — the pin's
// ease is history, and the sheet's frame is where the ease landed.
function drive9078(stage, tick, stream = 'v5') {
    const s = makeGame(7, 'run', stage)
    s.phase = 'play'
    const rig = makeCamRig()
    const marks = new Map()
    for (let t = 0; t <= tick; t++) {
        if (t > 0) step(s, padAt9078(t - 1, stream))
        const st = stateOf(s)
        const ideal = camPose(st, { mode: modeOf(st), attract: false })
        const p = { x: ideal.pos.x, y: ideal.pos.y, z: ideal.pos.z }
        const sk = { x: st.x, y: st.y + 0.9, z: st.z }
        const r = rig.place(p, sk, dt, t)
        rig.clamp(p)
        marks.set(t, { p: { ...p }, sk, r })
    }
    return marks
}
{
    // INSTANCE 1 — re-grounded on the DOCKS head (#12266): the #12184 cull
    // (bc10dea) filtered every FAR_MASS ring off the skatable strip, and the
    // LOT's v5 line rode exactly that sector — the skater now enters NO mass
    // anywhere on stage 11 (measured: zero inside ticks across all 20 recorded
    // streams, full length), so the lot head's witness went vacuous (worstSk
    // 0.00). The same-side law moves to the best remaining real mass ride: the
    // docks head's `keep` stream grazes a surviving mass for 51 straight ticks
    // ([182,232]) — skater and body INSIDE together the whole window (worst
    // -0.27 / -0.17), and a FrontSide surround culls from inside, so the lens
    // sees the skater. Endpoint-only blocking eased the body out through the
    // face on the lot head's old ride (the sheet's frame-01) — the row watches
    // the WHOLE window, not one tick: the cap is what holds the pin at
    // CAM_MIN_D while the skater is inside, and the masscap mutant's pin
    // escapes the face mid-window.
    const marks = drive9078(6, 232, 'keep')
    let crossings = 0
    let worstSk = 0, worstCam = 0
    for (let t = 182; t <= 232; t++) {
        const m = marks.get(t)
        const mSk = CAM.massClearance(m.sk.x, m.sk.y, m.sk.z)
        const mCam = CAM.massClearance(m.p.x, m.p.y, m.p.z)
        if ((mSk < 0) !== (mCam < 0)) crossings++
        worstSk = Math.min(worstSk, mSk)
        worstCam = Math.min(worstCam, mCam)
    }
    ok("#9078 L9 the docks head keeps the body on the skater's side of the far-city mass face for the whole ride (no face crossing — both inside, the mass culls)",
        crossings === 0 && worstSk < 0,
        `${crossings} face crossings in [182,232], skater to ${worstSk.toFixed(2)} m, body to ${worstCam.toFixed(2)} m`)
}
{
    // INSTANCE 2 — the east head at 329 (re-ground on the #9575 v5 re-record:
    // the coast route reaches the band edge ~41 ticks earlier than the crawl's
    // 370 did — the old pin now reads blocked false, body -0.05): the haze
    // bank's band entry blocks the line, and the ease's graze stays inside the
    // band's own slack (never seated deeper than the law keeps off).
    const m = drive9078(6, 400).get(329)
    const mCam = CAM.massClearance(m.p.x, m.p.y, m.p.z)
    ok("#9078 L9 the east head's haze-bank entry blocks the line and the ease graze stays inside the band slack",
        m.r.blocked && mCam >= -0.35,
        `blocked ${m.r.blocked}, body ${mCam.toFixed(2)} m (slack -0.35)`)
}
{
    // INSTANCE 2b — the east head past the band: over [440,500] the body never
    // seats deeper than the slack, and at 490 — the ideal INSIDE the band —
    // the cap holds it outside. The witness the masscap mutant reddens.
    const marks = drive9078(6, 500)
    let worst = Infinity
    for (let t = 440; t <= 500; t++) {
        const p = marks.get(t).p
        worst = Math.min(worst, CAM.massClearance(p.x, p.y, p.z))
    }
    const p490 = marks.get(490).p
    const at490 = CAM.massClearance(p490.x, p490.y, p490.z)
    ok("#9078 L9 the east head's cap holds the body out of the haze band past the entry (worst graze within slack; at 490 the ideal sits inside and the body stays out)",
        worst >= -0.35 && at490 >= 0,
        `worst ${worst.toFixed(2)} m, at 490 ${at490.toFixed(2)} m`)
}
{
    // INSTANCE 3 — the crowd's columns, column-BETWEEN geometry: skater and
    // body candidate on opposite sides of a figure, so the ENDPOINT is clear
    // and the column sits mid-line — the shape the recorded east head's
    // standee graze belongs to (a figure between lens and skater). The cap
    // stops the body before the column; the crowdclear mutant's body lands
    // past it, on the wrong side, with the figure between.
    const crowd = crowdKeepOff(300 * dt)
    const c = crowd[0]
    const rig = makeCamRig()
    // the line rides the band between the ground margin (+0.9) and the
    // column top (+1.8), so the ground law stays silent and the column is
    // the only block on the line — the cap's alone (measured: endpoint
    // clear, no L1-L8 term fires, the cap stops it at the column face).
    const sk = { x: c.x, y: c.y + 1.2, z: c.z + 6 }
    const p = { x: c.x, y: c.y + 1.2, z: c.z - 6 }
    rig.place(p, sk, dt, 300)
    const d = CAM.crowdClearance(p.x, p.y, p.z, crowd)
    ok('#9078 L10 a figure column on the sight line stops the body before it (the cap fires mid-line, not at the endpoint)',
        d >= 0 && p.z > c.z,
        `body ${d.toFixed(2)} m off the nearest column, ${(p.z - c.z).toFixed(2)} m on the skater's side (radius ${(CROWD_R + 0.3).toFixed(2)} m)`)
}
{
    // #9354 — THE BAND SIGN'S POST CAPS THE BODY MID-LINE: frame-03's geometry.
    // The plaza band kit's sign post stood BETWEEN lens and skater while the
    // ideal lens sat clear of it — the endpoint-only walk never ran, so the
    // refusal-set half (the post joining PROP_COLLIDERS, grindcheck's #9354
    // row) alone could not move that frame. The cap walks the same line with
    // the prop+band terms: the body stops on the skater's side of the post.
    // Column-BETWEEN geometry, the #9078 L10 row's idiom — and measured clean
    // at every tick: flat plaza ground (y = ground+1.2 rides between the
    // margin and the post's 2.2 m top), the endpoint clear of every term, and
    // the sign the ONLY block on the whole 12 m line (no figure, rail, band
    // face or surround near it). The ptcap mutant's body eases out past the
    // post — red.
    const AMB9354 = await import('../src/games/GrindCity/ambience.js')
    const post = AMB9354.PROP_COLLIDERS.find((c) => c.kind === 'sign' && Math.abs(c.x + 4.2) < 0.01 && Math.abs(c.z + 17.6) < 0.01)
    const rig = makeCamRig()
    const sk = { x: post.x, y: post.y0 + 1.2, z: post.z + 6 }
    const p = { x: post.x, y: post.y0 + 1.2, z: post.z - 6 }
    const r = rig.place(p, sk, dt, 300)
    ok('#9354 a band sign post on the sight line caps the body before it (the cap fires mid-line, not at the endpoint)',
        r.blocked === false && r.cap < r.d && p.z > post.z && propClearance(p.x, p.y, p.z) >= 0,
        `endpoint clear (blocked ${r.blocked}), cap ${r.cap.toFixed(2)} < d ${r.d.toFixed(2)}, body ${(p.z - post.z).toFixed(2)} m on the skater's side (post r ${post.r.toFixed(2)} m at z ${post.z})`)
}
{
    // #9354 rework — THE PARK AIR KEEPS ITS BEFORE FRAMING: the regression the
    // seat's verdict named on the first cut. A NON-band-kit column (a street
    // line's palm) standing mid-line with a CLEAR endpoint — the exact geometry
    // that pulled the park leg's lens in to a close-up under the broad
    // prop+band cap (park 4 → 3, BEFORE better). The scoped cap reads
    // BAND_KIT_COLLIDERS ALONE, so this column is not its world: the cap does
    // NOT fire, the pin stays at the full distance, the wide third-person
    // framing survives. Measured clean at every tick — flat ground, and no
    // rail, band face, surround or figure on the line, so the palm is the ONLY
    // prop on it and the endpoint clears it. This is the cap's complement to
    // the #9354 row above: that row proves the cap fires for the band kit's
    // post, this one proves it stays out of every other kit's column. Re-widen
    // the cap to propClearance (the capwide mutant) and this row reddens.
    const AMB9354R = await import('../src/games/GrindCity/ambience.js')
    const palm = AMB9354R.PROP_COLLIDERS.find((c) => c.kind === 'palm' && Math.abs(c.x + 31) < 0.01 && Math.abs(c.z + 39.5) < 0.01)
    const rigR = makeCamRig()
    const gcR = parkHeight(palm.x, palm.z)
    const skR = { x: palm.x, y: gcR + 1.2, z: palm.z + 6 }
    const pR = { x: palm.x, y: gcR + 1.2, z: palm.z - 6 }
    const rR = rigR.place(pR, skR, dt, 300)
    ok('#9354 rework a non-band-kit column mid-line does NOT cap — the park airs keep their before framing (the seat\'s regression, now scoped out)',
        rR.blocked === false && rR.cap >= rR.d - 1e-9 && rR.s >= rR.d - 1e-9
        && propClearance(palm.x, gcR + 1.2, palm.z) < 0,
        `endpoint clear (blocked ${rR.blocked}), cap ${rR.cap.toFixed(2)} = d ${rR.d.toFixed(2)} (no cap), pin ${rR.s.toFixed(2)} at full distance, palm mid-line blocks (propClearance ${propClearance(palm.x, gcR + 1.2, palm.z).toFixed(2)} m)`)
}
{
    // #9872 — THE PIN MAY NOT LAG PAST A CAP: the transit occlusion, cut. The
    // L9/L10/#9354 caps keep the TARGET on the skater's side of every column,
    // but the eased PIN trails it — scout round 9 recorded the body seated
    // INSIDE a standee's keep-off, the figure point-blank in frame, because a
    // turn dropped the cap faster than PIN_RATE could follow it down. This is
    // the TRANSIT geometry the static cap rows cannot see: a figure that starts
    // OFF the sight line and slides ONTO it as the skater moves, collapsing the
    // cap under a pin that is settled at the full distance. Synthetic (the
    // #9354 rows' idiom): the crowd clock FROZEN at tick 300 (the figure static,
    // the same poses crowdKeepOff drives the meshes with), the skater translating
    // so the line sweeps into the column. The clamp's law, asserted at EVERY
    // tick: the placed distance never passes the cap (s ≤ cap), the body is
    // never inside a figure's column, and the cut actually fires (non-vacuity —
    // a collapse of ≥ 1 m happened and capCut cut the pin). The figure is what
    // the cap holds off (just past the cap the column blocks, just before it
    // clear). The capcutgut mutant's pin eases through the band — red on s > cap
    // and on the body inside the column.
    //
    // #12365 — the anchor is the figure's POSITION, not its table index. The
    // figure table has grown since this row shipped (the L10 crowd #9078, the
    // corridor walkers #12274), and the old index-18 slot slid onto a different
    // figure: the scenario silently re-targeted at geometry nowhere near
    // (-12.0, 45.5) and the cap collapsed on the SKATER's own column instead of
    // the figure's. A table move must now ROUTE this row: anchor gone → the row
    // fails cleanly, named — it never crashes and never silently re-targets.
    // Re-measured on the re-anchored figure (walker [21] at (-12.0, 45.5), the
    // table's own pose law): it is the ONLY block on the whole swept line — the
    // worst non-crowd term is the ground margin, +0.03 m clear of the +0.9
    // keep-out (rails 22.8, props 27.5, bands 4.6) — the line sweeps into its
    // column at t≈30, and the deepest collapse is 8.85 m.
    const crowdT = crowdKeepOff(300 * dt)
    const c = crowdT.find((f) => Math.abs(f.x + 12) < 0.01 && Math.abs(f.z - 45.5) < 0.01)
    if (!c) {
        ok('#9872 the pin never lags past a cap — a column collapsing under a settled pin CUTS it to the cap (the body never transits the figure\'s band)',
            false, 'the anchor figure at (-12.0, 45.5) left the crowd table — re-measure and re-anchor the row (#12365)')
    } else {
        const cy = c.y
        const P = { x: c.x, y: cy + 1.2, z: c.z - 8 } // the ideal, fixed; the line rides the column band between the ground margin (+0.9) and the column top (+1.8)
        const rigT = makeCamRig()
        let sOverCap = false, bodyInCol = false, cutFired = false, minDepth = 0, initClear = false, initCapEqD = false, deep = null
        for (let t = 0; t <= 100; t++) {
            const sk = { x: c.x + 3 - 0.06 * t, y: cy + 1.2, z: c.z + 4 } // translates toward the figure's axis; the line sweeps into the column at ~t 30
            const p = { x: P.x, y: P.y, z: P.z } // place() mutates pos — a fresh ideal each tick
            const r = rigT.place(p, sk, dt, 300)
            if (t === 0) { initClear = r.blocked === false; initCapEqD = Math.abs(r.cap - r.d) < 1e-9 } // the line starts CLEAR and uncapped — the pin settles at the full distance
            if (r.s > r.cap + 1e-6) sOverCap = true // the placed distance never passes the cap
            if (CAM.crowdClearance(p.x, p.y, p.z, crowdT) < -1e-6) bodyInCol = true // the body never seats inside a figure's column
            if (r.capCut) cutFired = true
            const depth = r.d - r.cap
            if (depth > minDepth) { minDepth = depth; deep = { sk, r } } // the deepest collapse — the line through the figure's axis
        }
        // the figure is what the cap holds off: 0.6 m past the cap (inside the chord)
        // the column blocks; 0.1 m before it (outside) the line is clear. Guarded —
        // a mutant that removes the cap entirely (crowdclear) leaves no collapse to
        // measure, and the row must FAIL cleanly (minDepth < 1), not crash on a null.
        let figBlocks = false
        if (deep) {
            const u = { x: (P.x - deep.sk.x) / deep.r.d, y: (P.y - deep.sk.y) / deep.r.d, z: (P.z - deep.sk.z) / deep.r.d }
            const px = (t) => deep.sk.x + u.x * t, py = (t) => deep.sk.y + u.y * t, pz = (t) => deep.sk.z + u.z * t
            figBlocks = CAM.crowdClearance(px(deep.r.cap + 0.6), py(deep.r.cap + 0.6), pz(deep.r.cap + 0.6), crowdT) < 0
                && CAM.crowdClearance(px(deep.r.cap - 0.1), py(deep.r.cap - 0.1), pz(deep.r.cap - 0.1), crowdT) >= 0
        }
        ok('#9872 the pin never lags past a cap — a column collapsing under a settled pin CUTS it to the cap (the body never transits the figure\'s band)',
            initClear && initCapEqD && !sOverCap && !bodyInCol && cutFired && minDepth >= 1 && figBlocks,
            `init clear+uncapped (${initClear}/${initCapEqD}), s>cap ${sOverCap ? 'BREACH' : 'never'}, body-in-column ${bodyInCol ? 'YES' : 'never'}, cut ${cutFired ? 'fired' : 'NEVER'}, collapse ${minDepth.toFixed(2)} m, figure is the cap ${figBlocks}`)
    }
}

// ── #10454 L11 — THE FOREGROUND FADES, on the judged runs' own frozen ticks ──
// The law the issue names: anything between lens and rider fades out, and the
// rider is never hidden for more than a moment. These rows replay flat and
// line's frozen streams — the same texts grindbaseline records — through the
// rig's own per-frame path (frame(): camPose → place → clamp, the exact
// index.jsx chain) and the corridor/fade state, then bound the opaque window
// at FADE_WINDOW_MAX ticks. Non-vacuity comes first: the corridor MUST meet
// columns on these runs — the pre-fix repro at a2b927b measured 56 padded-
// column hit ticks on flat (bus stop 37, palm 7, sign 6, lamp 6) and 16 on
// line, the #9354-scoped mid-line cap class the seat verdict fenced off — a
// corridor that finds nothing would pass the bound trivially.
{
    const runFade = (streamKey, ticks) => {
        const s = makeGame(7, 'run'); s.phase = 'play'
        const rig = makeCamRig()
        const fade = CAM.makeFadeState(FADE_PROPS.length)
        const stream = STREAMS[streamKey]
        let hitTicks = 0, worst = 0, worstKind = '', rises = 0
        const runLen = new Int32Array(FADE_PROPS.length)
        const prev = new Float64Array(FADE_PROPS.length).fill(1)
        for (let i = 0; i < ticks && i < stream.length; i++) {
            const b = CHARS.indexOf(stream[i]); const m = b < 0 ? 0 : b
            step(s, { left: !!(m & 1), right: !!(m & 2), up: !!(m & 4), down: !!(m & 8), a: !!(m & 16), b: !!(m & 32) }, dt)
            const st = stateOf(s)
            if (st.phase === 'done') break
            const p = frame(rig, st, modeOf(st)).p
            const hits = CAM.corridorHits(p, { x: st.x, y: st.y, z: st.z }, FADE_PROPS)
            if (hits.length) hitTicks++
            fade.step(hits, dt)
            const hitSet = new Set(hits)
            for (let c = 0; c < FADE_PROPS.length; c++) {
                if (hitSet.has(c)) {
                    if (fade.opac[c] > prev[c] + 1e-9) rises++ // opacity climbing while the column occludes = a pop
                    if (fade.opac[c] > CAM.FADE_MID) {
                        runLen[c]++
                        if (runLen[c] > worst) { worst = runLen[c]; worstKind = FADE_PROPS[c].kind }
                    } else runLen[c] = 0
                } else runLen[c] = 0
                prev[c] = fade.opac[c]
            }
        }
        return { hitTicks, worst, worstKind, rises }
    }
    const flatL11 = runFade('v5', 700)
    const lineL11 = runFade('v0', 1024)
    ok('#10454 L11 the corridor meets what the lens actually hides — the judged runs ride through kit columns (the law is not vacuous)',
        flatL11.hitTicks > 0 && lineL11.hitTicks > 0,
        `flat ${flatL11.hitTicks} hit ticks, line ${lineL11.hitTicks} (pre-fix repro at a2b927b: 56 / 16)`)
    ok('#10454 L11 the rider is never hidden for more than a moment — the worst opaque window on the corridor is bounded on BOTH judged runs',
        flatL11.worst <= CAM.FADE_WINDOW_MAX && lineL11.worst <= CAM.FADE_WINDOW_MAX,
        `flat ${flatL11.worst}t (${flatL11.worstKind}), line ${lineL11.worst}t (${lineL11.worstKind}) ≤ ${CAM.FADE_WINDOW_MAX}t (${(CAM.FADE_WINDOW_MAX / 60).toFixed(2)} s) — a frozen fade measures 9t on both`)
    ok('…and the fade is one-way while a column occludes — no pop back above the hidden line mid-transit',
        flatL11.rises === 0 && lineL11.rises === 0,
        `rises-while-hit: flat ${flatL11.rises}, line ${lineL11.rises}`)
}

if (MUT) {
    console.log(`\nmutant ${MUT}: ${fails ? `CAUGHT (${fails} rows red)` : 'SURVIVES — check is toothless'}`)
    process.exit(fails ? 0 : 1)
}
console.log(`\ngrindcamcheck: ${fails ? `RED — ${fails} FAILED` : 'ALL GREEN'}`)
process.exit(fails ? 1 : 0)
