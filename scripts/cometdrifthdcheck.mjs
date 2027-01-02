// cometdrifthdcheck — COMET DRIFT HD (#465): the MODERN twin's harness.
//
// Node part (no browser): the rebuilt geometry is a faithful Gulch, the
// reused sim still holds its core rules, and the autopilot still wins the
// whole race. Browser part (dev server, headless Chrome): the WebGPU
// renderer boots (or falls back and says so), the canvas draws a real
// world (not black, not static), sparks are coupled to the drift state,
// and an end-table → restart round-trip works.
//
//   npm run cometdrifthdcheck
//   npm run cometdrifthdcheck -- --mutate     # breaks a load-bearing line, demands RED
//   npm run cometdrifthdcheck -- --skip-browser
//   npm run cometdrifthdcheck -- --throttle 4 # CPU-throttle every page — reproduces a
//                                             # slow machine family (#12920) on any box
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeGame, step, decide, stateHash, spin, gapsOf, KART_LEN, LAPS } from '../src/games/CometDrift/sim.js'
import { TRACK, COURSES, selectCourse, crestDipLaw, crestDust, wallLatAt } from '../src/games/CometDrift/track.js'
import { BANDS } from '../src/games/CometDrift/bands.js'
import { trackGeometryStats, buildKart, makePool, makeStreakPool, kartYaw, BUGGY_SCALE, BUGGY_FOOT, cameraCorridorAudit, wallTopSideAt, BANK_RISE, refOverlayStats, bloomDiscs, BLOOM2D_MIN_LUMA, seatRollYAt, seatBankAt, kerbOuterAt, wallOffSideAt, roadRollYAt, S } from '../src/games/CometDriftHD/scene.js'
import { selectorGeom, selectorHit } from '../src/games/CometDrift/selector.js'
import * as THREE from 'three'
import { plant, pull } from './lib/mutateguard.mjs'
import { snapshotServed, awaitServedChange } from './lib/delivery.mjs'

const args = process.argv.slice(2)
const MUTATE = args.includes('--mutate')
const MUTATE_CHIME = args.includes('--mutate-chime')
const MUTATE_BLOOM = args.includes('--mutate-bloom')
const MUTATE_MUSIC = args.includes('--mutate-music')
const MUTATE_WHO = args.includes('--mutate-who')
const MUTATE_TIER = args.includes('--mutate-tier')
const MUTATE_ZIG = args.includes('--mutate-zig')
const MUTATE_CULL = args.includes('--mutate-cull')
const MUTATE_LANDMARK = args.includes('--mutate-landmark')
const MUTATE_TRACKCULL = args.includes('--mutate-trackcull')
const MUTATE_SIGHT = args.includes('--mutate-sight')
const MUTATE_SEG = args.includes('--mutate-seg')
const MUTATE_STALLHARD = args.includes('--mutate-stallhard')
const MUTATE_RESCUE = args.includes('--mutate-rescue')
const MUTATE_EYE = args.includes('--mutate-eye')
const MUTATE_LINKREAD = args.includes('--mutate-linkread')
const MUTATE_CWALL = args.includes('--mutate-cwall')
const MUTATE_CALL = args.includes('--mutate-call')
const MUTATE_GO = args.includes('--mutate-go')
const MUTATE_DEFENDGO = args.includes('--mutate-defendgo')
const MUTATE_FINAL = args.includes('--mutate-final')
const MUTATE_SEAT = args.includes('--mutate-seat')
const MUTATE_SEATAIM = args.includes('--mutate-seataim')
const MUTATE_SEATLAP = args.includes('--mutate-seatlap')
const MUTATE_RUNOFF = args.includes('--mutate-runoff')
const SKIP_BROWSER = args.includes('--skip-browser')
// #12920: --throttle N — CDP CPU throttling on every page (harness.mjs's
// throttleCPU), the same flag shape heistclock carries: the M3 Studio 2
// window-sampling family is a slow-machine disease, and a slow machine is
// reproducible on any box as a flag rather than a surprise. 1/absent = full speed.
const THROTTLE = (() => {
    const i = args.indexOf('--throttle')
    return i >= 0 && args[i + 1] ? Number(args[i + 1]) || 0 : 0
})()
const HERE = dirname(fileURLToPath(import.meta.url))
const SHARD = resolve(HERE, '../src/games/CometDriftHD/index.jsx')
const SIM = resolve(HERE, '../src/games/CometDrift/sim.js')

// #8051: the dev-server URL of the module Vite serves for a source file, so
// every mutate proof can hash the served bytes (delivery.mjs) instead of
// grepping for want-strings esbuild may fold or re-quote away.
const modUrlFor = (file) => {
    const pageUrl = process.env.HD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift-hd`
    const rel = relative(resolve(HERE, '..'), file).split(sep).join('/')
    return pageUrl.split('?')[0].replace('/comet-drift-hd', '') + '/' + rel
}

let pass = 0; let fail = 0
const ok = (cond, msg) => {
    if (cond) { pass++; console.log(`  ok  ${msg}`) } else { fail++; console.log(`  FAIL ${msg}`) }
}

// #12920 window-sampling law: a gate that grades a state updated per render
// frame must wait for FRAMES, not blind milliseconds — on a machine that
// cannot keep up, a real-time wait lands before the new state renders and
// the sample reads the previous frame. settleFrames waits for N composited
// frames (the rAF chain resolves AFTER each frame's render is queued).
const settleFrames = (page, n = 3) => page.evaluate((k) => new Promise((res) => {
    let i = 0
    const s = () => { if (++i >= k) { res(); return } requestAnimationFrame(s) }
    requestAnimationFrame(s)
}), n)

// #12920: coverage floor for the frame-count gates. The floor's job is
// non-vacuity — prove the sampler actually watched the window across frames
// — not to demand 60 fps of a machine that cannot keep up. A window's reach
// is the frames THIS run sampled inside it: at 60 fps every window delivers
// far more than absFloor/0.8 frames, so min() keeps the shipped absolutes
// (5/100/15/5/40 — formula-verified); a slow box is held to the frames it
// could deliver, never below 2 (a one-off frame proves nothing, and a deaf
// event samples 0 and reddens every floor). The floor is non-vacuity ONLY:
// every law half beside it (=== 0, every(!d), the tick windows, the +40
// bloom threshold) is untouched.
const winFloor = (absFloor, len) => Math.max(2, Math.min(absFloor, Math.floor(len * 0.8)))

// mutate first: the dev server must serve the BROKEN module to the browser
const LINE = 'const spawnTick = () => {'
const MUTIL = 'const spawnTick = () => { return;'
let mutated = false
if (MUTATE) {
    const src = readFileSync(SHARD, 'utf8')
    if (!src.includes(LINE)) { console.error('MUTATE: load-bearing line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, src.replace(LINE, MUTIL))
    mutated = true
    console.log('  ..    mutated: particle spawning is dead — this run MUST report a FAIL')
    process.on('exit', () => {
        if (mutated) {
            pull(SHARD)
            console.log('  ..    mutation restored')
        }
    })
}

// #7894 who mutant: send the four player-feedback gates back to 'PLAYER' —
// but the shared sim names the player kart 'COMET' (sim.js PLAYER = { name:
// 'COMET' }, events carry who: k.name), so the bump thud, the lap chime, the
// best-lap ledger AND the spin shake all go deaf ('PLAYER' is nobody's name —
// #9866 found the spin gate had been deaf to every spin the sim could emit).
// This run MUST redden the name pin and both browser gates below.
const W1 = "if (ev.e === 'bump' && ev.who === 'COMET')"
const W2 = "if (ev.e === 'lap' && ev.who === 'COMET') { audioController.playTone(880"
const W3 = "if (ev.e === 'lap' && ev.who === 'COMET' && ev.t > 60)"
const W4 = "if (ev.e === 'spin' && ev.who === 'COMET')"
let whomutat = false
let whoPrev = null // #8051: served-module hash BEFORE the plant (delivery baseline)
if (MUTATE_WHO) {
    let wsrc = readFileSync(SHARD, 'utf8')
    for (const w of [W1, W2, W3, W4]) {
        if (!wsrc.includes(w)) { console.error(`MUTATE_WHO: gate not found — probing stale code: ${w}`); process.exit(2) }
        wsrc = wsrc.replace(w, w.replace("'COMET'", "'PLAYER'"))
    }
    if (!SKIP_BROWSER) whoPrev = await snapshotServed(modUrlFor(SHARD))
    plant(SHARD, wsrc)
    whomutat = true
    console.log('  ..    mutated: the feedback gates listen for PLAYER — the sim names the player COMET; pin + browser gates MUST report a FAIL')
    process.on('exit', () => {
        if (whomutat) {
            pull(SHARD)
            console.log('  ..    who mutation restored')
        }
    })
}

// #10895: kill the tier-climb voice — the drift ladder's climb is silent
// again, exactly the pre-fix build. The parity pins and the browser census
// gate MUST report FAILs on this run.
const TIER_HANDLER = `                if (ev.e === 'tier' && ev.who === 'COMET') {
                    tierCens++
                    audioController.playSweep(560 + ev.tier * 210, 960 + ev.tier * 280, 0.08, 'square', 0.07)
                }`
let tiermutat = false
if (MUTATE_TIER) {
    let tsrc = readFileSync(SHARD, 'utf8')
    if (!tsrc.includes(TIER_HANDLER)) { console.error('MUTATE_TIER: gate not found — probing stale code.'); process.exit(2) }
    plant(SHARD, tsrc.replace(TIER_HANDLER, '                /* tiermute: the climb is silent again */'))
    tiermutat = true
    console.log('  ..    mutated: the tier climb is silent — the #10895 gates MUST report FAILs')
    process.on('exit', () => {
        if (tiermutat) {
            pull(SHARD)
            console.log('  ..    tier mutation restored')
        }
    })
}


// #8285 cull mutant: fold the near-camera law's apply back to "everything
// visible" — the pre-fix build WAS this mutant. The escape browser gate and
// the source pin MUST report a FAIL on this run.
const CULL_L = 'if (c) ch.visible = !camCullHit(cx, cz, c)'
let cullmutat = false
if (MUTATE_CULL) {
    const csrc = readFileSync(SHARD, 'utf8')
    if (!csrc.includes(CULL_L)) { console.error('MUTATE_CULL: cull apply line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, csrc.replace(CULL_L, 'if (c) ch.visible = true'))
    cullmutat = true
    console.log('  ..    mutated: the near-camera law is dead — the escape gate + pin MUST report a FAIL')
    process.on('exit', () => {
        if (cullmutat) {
            pull(SHARD)
            console.log('  ..    cull mutation restored')
        }
    })
}
// #10279: the landmark gate — kill the apply line and the gantry slab gate
// (and its source pin) MUST report a FAIL.
const LANDMARK_L = 'landmarkGroup.visible = !landmarkCullHit(cx, cz, landmarkGroup.userData.cull, band)'
const LANDMARK_T = 'for (const t of landmarkTowers) t.visible = !camCullHit(cx, cz, t.userData.cull, true)'
let landmarkmutat = false
if (MUTATE_LANDMARK) {
    const lsrc = readFileSync(SHARD, 'utf8')
    if (!lsrc.includes(LANDMARK_L)) { console.error('MUTATE_LANDMARK: landmark apply line not found — probing stale code.'); process.exit(2) }
    if (!lsrc.includes(LANDMARK_T)) { console.error('MUTATE_LANDMARK: tower apply line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, lsrc.replace(LANDMARK_L, 'landmarkGroup.visible = true').replace(LANDMARK_T, ''))
    landmarkmutat = true
    console.log('  ..    mutated: the landmark gate law is dead — the gantry slab gate MUST report a FAIL')
    process.on('exit', () => {
        if (landmarkmutat) {
            pull(SHARD)
            console.log('  ..    landmark mutation restored')
        }
    })
}
// #10447: the trackside skirt — kill the apply line for the named SCENERY /
// tire-bar families (the pre-fix build WAS this mutant: they rode unnamed with
// no records, outside every law). The #10447 source pin MUST report a FAIL.
const TRACKCULL_L = 'for (const t of trackCullables) t.visible = !landmarkCullHit(cx, cz, t.userData.cull, band)'
let trackcullmutat = false
if (MUTATE_TRACKCULL) {
    const tsrc = readFileSync(SHARD, 'utf8')
    if (!tsrc.includes(TRACKCULL_L)) { console.error('MUTATE_TRACKCULL: trackside skirt apply line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, tsrc.replace(TRACKCULL_L, 'for (const t of trackCullables) t.visible = true'))
    trackcullmutat = true
    console.log('  ..    mutated: the trackside skirt is dead — the #10447 pin MUST report a FAIL')
    process.on('exit', () => {
        if (trackcullmutat) {
            pull(SHARD)
            console.log('  ..    trackcull mutation restored')
        }
    })
}
// #11903: the race-start call collision — kill the GO-flash gate on the
// defend tell and the source pin MUST report a FAIL (the pre-fix build WAS
// this mutant: the start pack always sits inside the defend window, so an
// ungated tell overprinted the 52 px GO! on every race's first 40 ticks).
const DEFENDGO_L = 'if (racing && !goDrawn) {'
let defendgomutat = false
if (MUTATE_DEFENDGO) {
    const dsrc = readFileSync(SHARD, 'utf8')
    if (!dsrc.includes(DEFENDGO_L)) { console.error('MUTATE_DEFENDGO: defend gate line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, dsrc.replace(DEFENDGO_L, 'if (racing) {'))
    defendgomutat = true
    console.log('  ..    mutated: the GO-flash gate on the defend tell is dead — the #11903 pin MUST report a FAIL')
    process.on('exit', () => {
        if (defendgomutat) {
            pull(SHARD)
            console.log('  ..    defendgo mutation restored')
        }
    })
}
// #10580: the off-course sightline law — kill the apply line and the seat gate
// MUST report a FAIL (the pre-fix build WAS this mutant: the runoff wall/plateau
// and the arch rode with no law, and a stall in the run-off by the line seated
// the eye against one slab of rock).
const SIGHT_L = 'm.visible = !inside && !hit'
let sightmutat = false
if (MUTATE_SIGHT) {
    const ssrc = readFileSync(SHARD, 'utf8')
    if (!ssrc.includes(SIGHT_L)) { console.error('MUTATE_SIGHT: sightline apply line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, ssrc.replace(SIGHT_L, 'm.visible = true'))
    sightmutat = true
    console.log('  ..    mutated: the sightline law is dead — the slab seat gate MUST report a FAIL')
    process.on('exit', () => {
        if (sightmutat) {
            pull(SHARD)
            console.log('  ..    sightline mutation restored')
        }
    })
}
// #10604: the segment half — kill it and the sandbank burial gate MUST report
// a FAIL. Measured on the scout's field (seed 42, 169 samples across the whole
// run-off): every slab cull is the EYE-TO-KART SEGMENT crossing the ribbon —
// the frame-coverage fan never decides one, it is the close-range net for the
// poses the segment cannot see. The segment is the half with teeth here: at
// the seated run-off stall and the seated escape the segment culls the
// wall/plateau slab, so killing it empties both gates' culled sets.
const SEG_L = 'const seg = sightRc.intersectObject(m, false).length > 0'
let segmutat = false
if (MUTATE_SEG) {
    const gsrc = readFileSync(SHARD, 'utf8')
    if (!gsrc.includes(SEG_L)) { console.error('MUTATE_SEG: segment line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, gsrc.replace(SEG_L, 'const seg = false'))
    segmutat = true
    console.log('  ..    mutated: the segment half is dead — the sandbank burial gate MUST report a FAIL')
    process.on('exit', () => {
        if (segmutat) {
            pull(SHARD)
            console.log('  ..    segment mutation restored')
        }
    })
}

// #10604: the eye-column half of the seat gate — revert it to the kart-only
// gate (the pre-fix build WAS this mutant: a kart that drives back out of the
// run-off turns the law off while the trail camera is still pinned against the
// slab, and the escape frame is one slab of rock). The escape seat gate MUST
// report a FAIL on this run.
const EYE_L = 'const offSight = Math.abs(P.lat) > clampPx || eyeLat > clampPx'
let eyemutat = false
if (MUTATE_EYE) {
    const esrc = readFileSync(SHARD, 'utf8')
    if (!esrc.includes(EYE_L)) { console.error('MUTATE_EYE: eye-gate line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, esrc.replace(EYE_L, 'const offSight = Math.abs(P.lat) > clampPx'))
    eyemutat = true
    console.log('  ..    mutated: the eye-column gate is dead — the escape seat gate MUST report a FAIL')
    process.on('exit', () => {
        if (eyemutat) {
            pull(SHARD)
            console.log('  ..    eye mutation restored')
        }
    })
}

// #8542 camera-wall mutant: disable the camera's wall-band clamp — the
// pre-fix build WAS this mutant (a wall-pin spin threw the eye outside the
// terrain ring). The wall-band browser gate and the source pin MUST report
// a FAIL on this run.
const CWALL_L = 'if (Math.abs(nCam.lat) > camCap) {'
let cwallmutat = false
if (MUTATE_CWALL) {
    const wsrc = readFileSync(SHARD, 'utf8')
    if (!wsrc.includes(CWALL_L)) { console.error('MUTATE_CWALL: camera wall-band clamp not found — probing stale code.'); process.exit(2) }
    plant(SHARD, wsrc.replace(CWALL_L, 'if (false && Math.abs(nCam.lat) > camCap) {'))
    cwallmutat = true
    console.log('  ..    mutated: the camera wall-band law is dead — the wall-band gate + pin MUST report a FAIL')
    process.on('exit', () => {
        if (cwallmutat) {
            pull(SHARD)
            console.log('  ..    cwall mutation restored')
        }
    })
}

// #9814 callout-column mutant: kill the stacking law (shift back to 0 — the
// pre-fix build WAS this mutant: a rival chain overprinted the stall band).
// The #9814 Node gates MUST report a FAIL on this run.
const CALL_L = 'const shift = active && active.stuck ? 36 : active && active.zig ? 17 : 0'
let callmutat = false
if (MUTATE_CALL) {
    const SCENE_M = resolve(HERE, '../src/games/CometDriftHD/scene.js')
    const csrc = readFileSync(SCENE_M, 'utf8')
    if (!csrc.includes(CALL_L)) { console.error('MUTATE_CALL: callout stacking law not found — probing stale code.'); process.exit(2) }
    plant(SCENE_M, csrc.replace(CALL_L, 'const shift = 0'))
    callmutat = true
    console.log('  ..    mutated: the callout column stacking law is dead — the #9814 gates MUST report a FAIL')
    process.on('exit', () => {
        if (callmutat) {
            pull(SCENE_M)
            console.log('  ..    call mutation restored')
        }
    })
}

// #10184 go-window mutant: fold the lap gate back to the bare window — the
// pre-fix build WAS this mutant (the crossing law re-arms lapStart on every
// line pass, so the 52 px callout re-fired at the head of lap 2/3/4). The
// #10184 source pins and the boundary sampler gate MUST report a FAIL.
const GO_L = "const goWanted = g.phase === 'count' || (g.phase === 'race' && P.lap === 0 && g.tick - P.lapStart < 40)"
let gomutat = false
if (MUTATE_GO) {
    const gsrc = readFileSync(SHARD, 'utf8')
    if (!gsrc.includes(GO_L)) { console.error('MUTATE_GO: the lap gate not found — probing stale code.'); process.exit(2) }
    plant(SHARD, gsrc.replace(GO_L, "const goWanted = g.phase === 'count' || (g.phase === 'race' && g.tick - P.lapStart < 40)"))
    gomutat = true
    console.log('  ..    mutated: the GO! lap gate is dead — the #10184 pins + boundary sampler MUST report a FAIL')
    process.on('exit', () => {
        if (gomutat) {
            pull(SHARD)
            console.log('  ..    go mutation restored')
        }
    })
}

// scout round 21 (#11463) final-lap mutant: kill the draw gate — the window
// never paints, so the #11463 pins and the browser sampler MUST report FAIL.
const FINAL_L = "finalDrawn = st.screen !== 'attract' && finalAt >= 0 && fAge >= 0 && fAge < 120 && (fAge < 90 || (g.tick >> 3) % 2 === 0)"
let finmutat = false
if (MUTATE_FINAL) {
    const fsrc = readFileSync(SHARD, 'utf8')
    if (!fsrc.includes(FINAL_L)) { console.error('MUTATE_FINAL: the draw gate not found — probing stale code.'); process.exit(2) }
    plant(SHARD, fsrc.replace(FINAL_L, 'finalDrawn = false'))
    finmutat = true
    console.log('  ..    mutated: the FINAL LAP draw gate is dead — the #11463 pins + sampler MUST report a FAIL')
    process.on('exit', () => {
        if (finmutat) {
            pull(SHARD)
            console.log('  ..    final mutation restored')
        }
    })
}

// #11480 toast-seat mutant: fold the WATCH toast back to the shared default
// dock (top 8rem, centered) — the pre-fix build WAS this mutant: the emerald
// band sat exactly on the course-name row (39u) and the BEST row (48u) for
// the whole 3500ms hold, on every watch seat. The seat pins AND the
// rect-overlap browser legs MUST report FAILs on this run.
const TOAST_L = '{padOn && watching && <WatchToast className="absolute z-50" style={toastStyle} />}'
let toastmutat = false
let toastPrev = null // #8051: served-module hash BEFORE the plant (delivery baseline)
if (args.includes('--mutate-toast')) {
    const tsrc = readFileSync(SHARD, 'utf8')
    if (!tsrc.includes(TOAST_L)) { console.error('MUTATE_TOAST: the toast seat not found — probing stale code.'); process.exit(2) }
    if (!SKIP_BROWSER) toastPrev = await snapshotServed(modUrlFor(SHARD))
    plant(SHARD, tsrc.replace(TOAST_L, '{padOn && watching && <WatchToast className="absolute z-50" />}'))
    toastmutat = true
    console.log('  ..    mutated: the WATCH toast rides the shared 8rem dock again — it covers the course-name row; seat pins + rect-overlap legs MUST report FAILs')
    process.on('exit', () => {
        if (toastmutat) {
            pull(SHARD)
            console.log('  ..    toast mutation restored')
        }
    })
}

// #8051 delivery proof (the WHO/mapdock pattern): the served bytes must
// change after the plant, else the browser legs would measure clean code.
if (args.includes('--mutate-toast') && !SKIP_BROWSER) {
    const modUrl = modUrlFor(SHARD)
    if (toastPrev == null) {
        console.error(`MUTATE_TOAST: could not snapshot ${modUrl} before the plant (dev server down?) — delivery unprovable. Start the dev server and rerun.`)
        process.exit(2)
    }
    if (!(await awaitServedChange(toastPrev, modUrl))) {
        console.error(`MUTATE_TOAST: ${modUrl} served bytes never changed after the plant in 60s — the browser legs would measure clean code. Restart the dev server and rerun.`)
        process.exit(2)
    }
    console.log('  ..    dev server confirmed: the browser will be handed the mutated toast seat')
}

// #8967 seat mutant: fold the off-road seat law back to the linear road-camber
// extrapolation — the pre-fix build WAS this mutant (the kart sank up to its
// cage in the sand). The seat law gates MUST report a FAIL on this run; the
// law grades a cache-busted import of scene.js so the planted body is the one
// under test.
const SEAT_L = 'return (side * kr * rb + 0.045) * (1 - t) + 0.045 * t'
let seatmutat = false
if (MUTATE_SEAT) {
    const seatPath = resolve(HERE, '../src/games/CometDriftHD/scene.js')
    const ssrc = readFileSync(seatPath, 'utf8')
    if (!ssrc.includes(SEAT_L)) { console.error('MUTATE_SEAT: seat law line not found — probing stale code.'); process.exit(2) }
    plant(seatPath, ssrc.replace(SEAT_L, 'return lat * rb'))
    seatmutat = true
    console.log('  ..    mutated: the off-road seat law is dead (linear camber extrapolation) — the seat law gates MUST report a FAIL')
    process.on('exit', () => {
        if (seatmutat) {
            pull(seatPath)
            console.log('  ..    seat mutation restored')
        }
    })
}

// Round-9 scout (#10236): kill the lifted eye's sink law — the runoff-band
// aim blend that keeps the kart composed while the eye rides above the wall
// top. The seat-aim gate below MUST report a FAIL with it dead.
const SEATAIM_L = 'if (camLift > 0.3 && P.spinT === 0 && (P.offroad || Math.abs(P.lat) > clampPx)) {'
let seataimmutat = false
let seataimPrev = null
if (MUTATE_SEATAIM) {
    const asrc = readFileSync(SHARD, 'utf8')
    if (!asrc.includes(SEATAIM_L)) { console.error('MUTATE_SEATAIM: seat-aim law line not found — probing stale code.'); process.exit(2) }
    if (!SKIP_BROWSER) seataimPrev = await snapshotServed(modUrlFor(SHARD))
    plant(SHARD, asrc.replace(SEATAIM_L, 'if (false && camLift > 0.3 && P.spinT === 0 && (P.offroad || Math.abs(P.lat) > clampPx)) {'))
    seataimmutat = true
    console.log('  ..    mutated: the runoff seat-aim blend is dead — the seat-aim gate MUST report a FAIL')
    process.on('exit', () => {
        if (seataimmutat) {
            pull(SHARD)
            console.log('  ..    seat-aim mutation restored')
        }
    })
}
// #8051 delivery proof: the plant only counts once the served bytes prove the
// browser will be handed the mutated module (the first seat-aim proof ran
// against a stale dev-server cache — the gates measured the unmutated code
// and the mutation looked like a no-op).
// #13191 scout round 33: the seat-lap record gate. A WATCH-seat lap must
// never bank as the player's BEST/top-3; the mutant drops the !st.plan half
// and the browser leg below must redden.
const SEATLAP_L = 'if (live && !st.plan) {'
let seatlapmutat = false
if (MUTATE_SEATLAP) {
    const ssrc = readFileSync(SHARD, 'utf8')
    if (!ssrc.includes(SEATLAP_L)) { console.error('MUTATE_SEATLAP: seat-lap gate line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, ssrc.replace(SEATLAP_L, 'if (live) {'))
    seatlapmutat = true
}

if (MUTATE_SEATAIM && !SKIP_BROWSER) {
    const modUrl = modUrlFor(SHARD)
    if (seataimPrev == null) {
        console.error(`MUTATE_SEATAIM: could not snapshot ${modUrl} before the plant (dev server down?) — delivery unprovable. Start the dev server and rerun.`)
        process.exit(2)
    }
    if (!(await awaitServedChange(seataimPrev, modUrl))) {
        console.error(`MUTATE_SEATAIM: ${modUrl} served bytes never changed after the plant in 60s — the plant never reached the browser (no-op mutation, wrong file, or dead server). Restart the dev server and rerun.`)
        process.exit(2)
    }
    console.log('  ..    dev server confirmed: the browser will be handed the mutated module')
}

// #8051 delivery proof (replaces the #7894 want-string poll): esbuild
// constant-folds and re-quotes on serve, so marker strings can never prove
// delivery — slot c's attracthud proof aborted on exactly that (#8047).
// The witness that cannot be folded: the served module's BYTES must change
// after the plant (mutateguard guarantees nothing else moves mid-run).
if (MUTATE_WHO && !SKIP_BROWSER) {
    const modUrl = modUrlFor(SHARD)
    if (whoPrev == null) {
        console.error(`MUTATE_WHO: could not snapshot ${modUrl} before the plant (dev server down?) — delivery unprovable. Start the dev server and rerun.`)
        process.exit(2)
    }
    if (!(await awaitServedChange(whoPrev, modUrl))) {
        console.error(`MUTATE_WHO: ${modUrl} served bytes never changed after the plant in 60s — the plant never reached the browser (no-op mutation, wrong file, or dead server). Restart the dev server and rerun.`)
        process.exit(2)
    }
    console.log('  ..    dev server confirmed: the browser will be handed the mutated module')
}

// #8535 linkread mutant: kill the named rival readout draw — the census and
// the readout state stay green (the drain still tracks every payer), but
// nothing paints, so the named-readout browser gates MUST report a FAIL.
const LR_LAW = "if (st.screen !== 'attract' && rLinkN > 0 && g.tick - rLinkAt < 55) {"
let linkreadmutat = false
let linkPrev = null
if (MUTATE_LINKREAD) {
    let lsrc = readFileSync(SHARD, 'utf8')
    if (!lsrc.includes(LR_LAW)) { console.error(`MUTATE_LINKREAD: gate not found — probing stale code: ${LR_LAW}`); process.exit(2) }
    lsrc = lsrc.replace(LR_LAW, "if (false && st.screen !== 'attract' && rLinkN > 0 && g.tick - rLinkAt < 55) {")
    if (!SKIP_BROWSER) linkPrev = await snapshotServed(modUrlFor(SHARD))
    plant(SHARD, lsrc)
    linkreadmutat = true
    console.log('  ..    mutated: the named rival readout never paints — the readout browser gates MUST report a FAIL')
    process.on('exit', () => {
        if (linkreadmutat) {
            pull(SHARD)
            console.log('  ..    linkread mutation restored')
        }
    })
}
if (MUTATE_LINKREAD && !SKIP_BROWSER) {
    const modUrl = modUrlFor(SHARD)
    if (linkPrev == null) {
        console.error(`MUTATE_LINKREAD: could not snapshot ${modUrl} before the plant (dev server down?) — delivery unprovable. Start the dev server and rerun.`)
        process.exit(2)
    }
    if (!(await awaitServedChange(linkPrev, modUrl))) {
        console.error(`MUTATE_LINKREAD: ${modUrl} served bytes never changed after the plant in 60s — the plant never reached the browser (no-op mutation, wrong file, or dead server). Restart the dev server and rerun.`)
        process.exit(2)
    }
    console.log('  ..    dev server confirmed: the browser will be handed the mutated module')
}

// #7927 zig mutant: kill the lesson draw — the law still fires in the sim
// (the Node gates stay green) but nothing paints, so the browser lesson
// gates MUST report a FAIL (solid-hold, blink, desktop pixels, phone
// pixels). This is the stage's "prove it can fail" half: the pre-#7927
// build WAS this mutant — HD consumed no zigHint and drew nothing.
const ZLINE = 'const zigBlink = zigOn && (g.zigHintT > 60 || (g.tick >> 3) % 2 === 0)'
const ZUTIL = 'const zigBlink = false && zigOn && (g.zigHintT > 60 || (g.tick >> 3) % 2 === 0)'
let zigmutat = false
let zigPrev = null // #8051: served-module hash BEFORE the plant (delivery baseline)
if (MUTATE_ZIG) {
    let zsrc = readFileSync(SHARD, 'utf8')
    if (!zsrc.includes(ZLINE)) { console.error(`MUTATE_ZIG: gate not found — probing stale code: ${ZLINE}`); process.exit(2) }
    if (!SKIP_BROWSER) zigPrev = await snapshotServed(modUrlFor(SHARD))
    plant(SHARD, zsrc.replace(ZLINE, ZUTIL))
    zigmutat = true
    console.log('  ..    mutated: the lesson never paints — the four browser lesson gates MUST report a FAIL')
    process.on('exit', () => {
        if (zigmutat) {
            pull(SHARD)
            console.log('  ..    zig mutation restored')
        }
    })
}

// #8051 delivery proof (see the WHO block): served bytes must change. The
// old `zigBlink = false` marker only survived by luck — esbuild folds the
// planted `false && ...` into `false`, so the served form happened to still
// contain the substring; a differently-shaped plant would not (#8047).
if (MUTATE_ZIG && !SKIP_BROWSER) {
    const modUrl = modUrlFor(SHARD)
    if (zigPrev == null) {
        console.error(`MUTATE_ZIG: could not snapshot ${modUrl} before the plant (dev server down?) — delivery unprovable. Start the dev server and rerun.`)
        process.exit(2)
    }
    if (!(await awaitServedChange(zigPrev, modUrl))) {
        console.error(`MUTATE_ZIG: ${modUrl} served bytes never changed after the plant in 60s — the plant never reached the browser. Restart the dev server and rerun.`)
        process.exit(2)
    }
    console.log('  ..    dev server confirmed: the browser will be handed the mutated module')
}

// #8047 attracthud mutant: un-gate the instrument panels — the title screen
// carries the demo race's HUD again (POS / speed / LAP / minimap over the
// menu), exactly the pre-#8047 hole. The law pin AND the browser clean-race
// gates MUST report a FAIL under this run.
const AHLINE = "if (st.screen === 'attract') { zigDrawn = false; stuckDrawn = false; goDrawn = false; gapDrawn = false; finalDrawn = false; return }"
const AHUTIL = "if (false && st.screen === 'attract') { zigDrawn = false; stuckDrawn = false; goDrawn = false; gapDrawn = false; finalDrawn = false; return }"
let attracthudmutat = false
if (args.includes('--mutate-attracthud')) {
    const asrc = readFileSync(SHARD, 'utf8')
    if (!asrc.includes(AHLINE)) { console.error('MUTATE_ATTRACTHUD: gate not found — probing stale code.'); process.exit(2) }
    plant(SHARD, asrc.replace(AHLINE, AHUTIL))
    attracthudmutat = true
    console.log('  ..    mutated: the instrument panels ride the attract again — the law pin + browser gates MUST report a FAIL')
    process.on('exit', () => {
        if (attracthudmutat) {
            pull(SHARD)
            console.log('  ..    attracthud mutation restored')
        }
    })
}

// #8047 delivery proof: like #7894/#7927's — the mutation only means anything
// if the dev server hands the BROWSER the broken module (the #2047/stale-cache
// lesson). esbuild re-quotes string literals in the served form, so both quote
// styles are accepted.
if (args.includes('--mutate-attracthud') && !SKIP_BROWSER) {
    const pageUrl = process.env.HD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift-hd`
    const modUrl = pageUrl.split('?')[0].replace('/comet-drift-hd', '') + '/src/games/CometDriftHD/index.jsx'
    const servedMut = (s) => s.includes('false && st.screen === "attract"') || s.includes("false && st.screen === 'attract'")
    let served = ''
    for (let i = 0; i < 20 && !servedMut(served); i++) {
        try { served = await (await fetch(modUrl)).text() } catch { served = '' }
        if (!servedMut(served)) await new Promise((r) => setTimeout(r, 1000))
    }
    if (!servedMut(served)) {
        console.error(`MUTATE_ATTRACTHUD: ${modUrl} served module never carried the mutation for 20s — restart the dev server and rerun.`)
        process.exit(2)
    }
    console.log('  ..    dev server confirmed: the browser will be handed the mutated module')
}

// #8059 coursehud mutant: kill the course-name row — the law pin AND the
// #8059 browser gate MUST report a FAIL (mid-race the race names nothing
// again, exactly the pre-#8059 hole). The pin carries the statement's own
// indent, so the `if (false)`-prefixed plant breaks it too (#8047's
// precedent). Delivery proof uses the #8051 shape: esbuild may fold the
// planted `if (false)` away, so no marker string can witness it — the served
// module's bytes changing is the un-foldable witness.
const CHLINE = '\n                hctx.fillText(COURSE.short, Math.round(W / 2), Math.round(TOP + 39 * u))'
const CHUTIL = '\n                if (false) hctx.fillText(COURSE.short, Math.round(W / 2), Math.round(TOP + 39 * u))'
let coursemutat = false
let coursePrev = null // #8059: served-module hash BEFORE the plant (delivery baseline)
if (args.includes('--mutate-coursehud')) {
    const csrc = readFileSync(SHARD, 'utf8')
    if (!csrc.includes(CHLINE)) { console.error('MUTATE_COURSEHUD: course-name row not found — probing stale code.'); process.exit(2) }
    if (!SKIP_BROWSER) coursePrev = await snapshotServed(modUrlFor(SHARD))
    plant(SHARD, csrc.replace(CHLINE, CHUTIL))
    coursemutat = true
    console.log('  ..    mutated: the course name never paints — the law pin + #8059 browser gates MUST report a FAIL')
    process.on('exit', () => {
        if (coursemutat) {
            pull(SHARD)
            console.log('  ..    coursehud mutation restored')
        }
    })
}

// #8059 delivery proof (the #8051 shape — see the WHO/ZIG blocks): the
// mutation only means anything if the dev server hands the BROWSER the broken
// module (the #2047/stale-cache lesson).
if (args.includes('--mutate-coursehud') && !SKIP_BROWSER) {
    const modUrl = modUrlFor(SHARD)
    if (coursePrev == null) {
        console.error(`MUTATE_COURSEHUD: could not snapshot ${modUrl} before the plant (dev server down?) — delivery unprovable. Start the dev server and rerun.`)
        process.exit(2)
    }
    if (!(await awaitServedChange(coursePrev, modUrl))) {
        console.error(`MUTATE_COURSEHUD: ${modUrl} served bytes never changed after the plant in 60s — the plant never reached the browser. Restart the dev server and rerun.`)
        process.exit(2)
    }
    console.log('  ..    dev server confirmed: the browser will be handed the mutated module')
}

// chime mutant (#478 item 5): flatten the gold bell's sparkle so the ladder's
// chime stops rising — the gold-bell gate MUST go red under this run.
const AUDIO = resolve(HERE, '../src/games/CometDriftHD/audio.js')
const CLINE = 'export const GOLD_BELL = 3136'
const CUTIL = 'export const GOLD_BELL = 120'
let chimemutat = false
if (MUTATE_CHIME) {
    const csrc = readFileSync(AUDIO, 'utf8')
    if (!csrc.includes(CLINE)) { console.error('MUTATE_CHIME: gold-bell line not found — probing stale code.'); process.exit(2) }
    plant(AUDIO, csrc.replace(CLINE, CUTIL))
    chimemutat = true
    console.log('  ..    mutated: gold bell no longer rings on top — the chime gate MUST report a FAIL')
    process.on('exit', () => {
        if (chimemutat) {
            pull(AUDIO)
            console.log('  ..    chime mutation restored')
        }
    })
}

// #1001 music mutant: push the comet bed's opening hook a semitone out of G
// major — the in-key gate MUST go red under this run (the bed must stay musical).
const ACMUS = resolve(HERE, '../src/utils/AudioController.js')
const QLINE = '67, 0, 71, 0, 74, 0, 71, 0'
const QUTIL = '68, 0, 71, 0, 74, 0, 71, 0'
let musicmutat = false
if (MUTATE_MUSIC) {
    const msrc = readFileSync(ACMUS, 'utf8')
    if (!msrc.includes(QLINE)) { console.error('MUTATE_MUSIC: comet lead not found — probing stale code.'); process.exit(2) }
    plant(ACMUS, msrc.replace(QLINE, QUTIL))
    musicmutat = true
    console.log('  ..    mutated: the comet hook has an off-key tone — the in-key music gate MUST report a FAIL')
    process.on('exit', () => {
        if (musicmutat) {
            pull(ACMUS)
            console.log('  ..    music mutation restored')
        }
    })
}

// #478 item 1 bloom mutant: drop the post chain on the node backend — the
// chain-presence gate MUST go red under this run.
const BLINE = 'post = buildPostChain(renderer)'
const BUTIL = 'post = null /* bloommut */'
let bloommutat = false
if (MUTATE_BLOOM) {
    const bsrc = readFileSync(SHARD, 'utf8')
    if (!bsrc.includes(BLINE)) { console.error('MUTATE_BLOOM: chain line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, bsrc.replace(BLINE, BUTIL))
    bloommutat = true
    console.log('  ..    mutated: the post chain never builds — the bloom gates MUST report a FAIL')
    process.on('exit', () => {
        if (bloommutat) {
            pull(SHARD)
            console.log('  ..    bloom mutation restored')
        }
    })
}

// #1016 bloom2d mutant: kill the refuge's 2D additive pass (never paint) — the
// refuge-glow browser gates MUST go red under this run.
const B2LINE = 'const BLOOM2D_ON = true'
const B2UTIL = 'const BLOOM2D_ON = false /* bloom2dmut */'
let bloom2dmutat = false
if (args.includes('--mutate-bloom2d')) {
    const b2src = readFileSync(SHARD, 'utf8')
    if (!b2src.includes(B2LINE)) { console.error('MUTATE_BLOOM2D: fallback flag not found — probing stale code.'); process.exit(2) }
    plant(SHARD, b2src.replace(B2LINE, B2UTIL))
    bloom2dmutat = true
    console.log('  ..    mutated: the refuge 2D bloom never paints — the gold-payoff gates MUST report a FAIL')
    process.on('exit', () => {
        if (bloom2dmutat) {
            pull(SHARD)
            console.log('  ..    bloom2d mutation restored')
        }
    })
}

// #794 selector mutant: collapse the chevron offset onto the centre — the
// flank / overlap / start-zone-clear gates MUST go red under this run.
const OLINE = 'const off = Math.max(hw + Math.round(16 * u), Math.min(want, Math.round(W / 2 - hw - Math.round(2 * u))))'
const OUTIL = 'const off = Math.round(hw / 2) /* selectmut */'
let selectmutat = false
if (args.includes('--mutate-select')) {
    const osrc = readFileSync(resolve(HERE, '../src/games/CometDriftHD/scene.js'), 'utf8')
    if (!osrc.includes(OLINE)) { console.error('MUTATE_SELECT: offset law not found — probing stale code.'); process.exit(2) }
    const pSel = resolve(HERE, '../src/games/CometDriftHD/scene.js')
    plant(pSel, osrc.replace(OLINE, OUTIL)) // #2049: was a raw writeFileSync — pull() at exit was a silent no-op (corpse path)
    selectmutat = true
    console.log('  ..    mutated: the chevrons collapse onto the centre — the #794 selector gates MUST report a FAIL')
    process.on('exit', () => {
        if (selectmutat) {
            pull(pSel)
            console.log('  ..    selector mutation restored')
        }
    })
}

// #478 item 3 spin-blur mutant: freeze the blur law at zero — the kart-feel
// gates MUST go red under this run.
const SCENE = resolve(HERE, '../src/games/CometDriftHD/scene.js')
const TRACKJS = resolve(HERE, '../src/games/CometDrift/track.js')
const SLINE = 'export const spinBlurAt = (v) => Math.min(1, Math.max(0, (v - 2.5) / 4.5))'
const SUTIL = 'export const spinBlurAt = (v) => 0 /* spinmut */'
let spinmutat = false
if (args.includes('--mutate-spin')) {
    const ssrc = readFileSync(SCENE, 'utf8')
    if (!ssrc.includes(SLINE)) { console.error('MUTATE_SPIN: blur law not found — probing stale code.'); process.exit(2) }
    plant(SCENE, ssrc.replace(SLINE, SUTIL))
    spinmutat = true
    console.log('  ..    mutated: spokes never blur — the kart-feel gates MUST report a FAIL')
    process.on('exit', () => {
        if (spinmutat) {
            pull(SCENE)
            console.log('  ..    spin mutation restored')
        }
    })
}

// #9866 run-off seat law mutant: kill BOTH law bodies — the shake scale
// returns the identity and the aim blend returns 0. The Node law gates MUST
// report a FAIL under this run (the phone run-off audit reddens the same way
// under its own --mutate-runoff).
const RL1 = '    return d <= off ? 1 : off / d'
const RU1 = '    return 1 /* runoffmut */'
const RL2 = '    return (Math.cos(sa) - ct) / (1 - ct)'
const RU2 = '    return 0 /* runoffmut */'
let runoffmut = false
if (MUTATE_RUNOFF) {
    let rsrc = readFileSync(SCENE, 'utf8')
    for (const [l, u] of [[RL1, RU1], [RL2, RU2]]) {
        if (!rsrc.includes(l)) { console.error(`MUTATE_RUNOFF: law line not found — probing stale code: ${l}`); process.exit(2) }
        rsrc = rsrc.replace(l, u)
    }
    plant(SCENE, rsrc)
    runoffmut = true
    console.log('  ..    mutated: the run-off seat laws are dead — the Node law gates MUST report a FAIL')
    process.on('exit', () => {
        if (runoffmut) {
            pull(SCENE)
            console.log('  ..    run-off mutation restored')
        }
    })
}

// #1002 ghost mutant: silence the reflection — the smear-band / live-opacity
// gates MUST go red under this run.
const GHLINE = '    base: 0.5,       // opacity at the camera, fading linearly to 0 at range'
const GHUTIL = '    base: 0,       // opacity at the camera, fading linearly to 0 at range /* ghostmut */'
let ghostmutat = false
if (args.includes('--mutate-ghost')) {
    const gsrc = readFileSync(SCENE, 'utf8')
    if (!gsrc.includes(GHLINE)) { console.error('MUTATE_GHOST: ghost base not found — probing stale code.'); process.exit(2) }
    plant(SCENE, gsrc.replace(GHLINE, GHUTIL))
    ghostmutat = true
    console.log('  ..    mutated: the ghost never gains opacity — the reflection gates MUST report a FAIL')
    process.on('exit', () => {
        if (ghostmutat) {
            pull(SCENE)
            console.log('  ..    ghost mutation restored')
        }
    })
}

// #1002 mesa-shadow mutant: shorten the shadow law so no mesa clears the
// min-length — the count / corridor gates MUST go red under this run.
const MSLINE = '    lenK: 2.6,    // shadow length per unit of mesa height (the low sun)'
const MSUTIL = '    lenK: 0.05,    // shadow length per unit of mesa height (the low sun) /* msmut */'
let msmutat = false
if (args.includes('--mutate-mesashadow')) {
    const msrc = readFileSync(SCENE, 'utf8')
    if (!msrc.includes(MSLINE)) { console.error('MUTATE_MESASHADOW: shadow law not found — probing stale code.'); process.exit(2) }
    plant(SCENE, msrc.replace(MSLINE, MSUTIL))
    msmutat = true
    console.log('  ..    mutated: mesa shadows cannot reach the min length — the mesa-shadow gates MUST report a FAIL')
    process.on('exit', () => {
        if (msmutat) {
            pull(SCENE)
            console.log('  ..    mesa-shadow mutation restored')
        }
    })
}

// #478 item 4 streak mutant: collapse the stretch law — the camera-aligned
// dash gates MUST go red under this run.
const SLAW = 'export const streakLen = (len, speed) => len * (0.3 + 0.7 * Math.min(1, speed / 0.05))'
const SUTIL2 = 'export const streakLen = (len, speed) => 0 /* streakmut */'
let streakmutat = false
if (args.includes('--mutate-streak')) {
    const ssrc = readFileSync(SCENE, 'utf8')
    if (!ssrc.includes(SLAW)) { console.error('MUTATE_STREAK: streak law not found — probing stale code.'); process.exit(2) }
    plant(SCENE, ssrc.replace(SLAW, SUTIL2))
    streakmutat = true
    console.log('  ..    mutated: streaks never stretch — the gold-dash gates MUST report a FAIL')
    process.on('exit', () => {
        if (streakmutat) {
            pull(SCENE)
            console.log('  ..    streak mutation restored')
        }
    })
}

// #481 buggy-polish mutant: collapse the shadow ellipse to a disc and kill the
// lamp idle glow — the #481 gates MUST go red under this run.
const FLINE = 'export const BUGGY_FOOT = { l: +(3.44 * BUGGY_SCALE).toFixed(3), w: +(1.98 * BUGGY_SCALE).toFixed(3) }'
const FUTIL = 'export const BUGGY_FOOT = { l: +(3.44 * BUGGY_SCALE).toFixed(3), w: +(3.44 * BUGGY_SCALE).toFixed(3) } /* footmut */'
const ILINE = 'export const BRAKE_IDLE = 0.35'
const IUTIL = 'export const BRAKE_IDLE = 0 /* lampmut */'
let footmutat = false
if (args.includes('--mutate-buggy')) {
    const fsrc = readFileSync(SCENE, 'utf8')
    if (!fsrc.includes(FLINE) || !fsrc.includes(ILINE)) { console.error('MUTATE_BUGGY: footprint/lamp lines not found — probing stale code.'); process.exit(2) }
    plant(SCENE, fsrc.replace(FLINE, FUTIL).replace(ILINE, IUTIL))
    footmutat = true
    console.log('  ..    mutated: shadow is a disc again and lamps are dead — the #481 gates MUST report FAILs')
    process.on('exit', () => {
        if (footmutat) {
            pull(SCENE)
            console.log('  ..    buggy mutation restored')
        }
    })
}

// #478 item 6 star mutant: freeze the twinkle law at full — the dusk-sky
// gates MUST go red under this run.
const TLAW = 'export const twinkle = (phase, tick) => 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(tick * 0.055 + phase * Math.PI * 2))'
const TUTIL = 'export const twinkle = (phase, tick) => 1 /* starmut */'
let starmutat = false
if (args.includes('--mutate-stars')) {
    const tsrc = readFileSync(SCENE, 'utf8')
    if (!tsrc.includes(TLAW)) { console.error('MUTATE_STARS: twinkle law not found — probing stale code.'); process.exit(2) }
    plant(SCENE, tsrc.replace(TLAW, TUTIL))
    starmutat = true
    console.log('  ..    mutated: stars never twinkle — the dusk-sky gates MUST report a FAIL')
    process.on('exit', () => {
        if (starmutat) {
            pull(SCENE)
            console.log('  ..    star mutation restored')
        }
    })
}

// #478 item 7 wall-tint mutant: collapse the cycle to one section — the wall
// variety gates MUST go red under this run (stone tiles past identically).
const WLINE = 'export const WALL_TINT_STEPS = 16'
const WUTIL = 'export const WALL_TINT_STEPS = 0 /* wallmut */'
let wallmutat = false
if (args.includes('--mutate-wall')) {
    const wsrc = readFileSync(SCENE, 'utf8')
    if (!wsrc.includes(WLINE)) { console.error('MUTATE_WALL: tint step count not found — probing stale code.'); process.exit(2) }
    plant(SCENE, wsrc.replace(WLINE, WUTIL))
    wallmutat = true
    console.log('  ..    mutated: the wall tint never varies — the variety gates MUST report a FAIL')
    process.on('exit', () => {
        if (wallmutat) {
            pull(SCENE)
            console.log('  ..    wall mutation restored')
        }
    })
}

// #502 item 1 skin mutant: flatten every course onto the dusk tint — the
// per-course skin gates MUST go red under this run (noon wears a sunset).
const KLINE = 'export const tintFor = (id) => COURSE_TINTS[id] || COURSE_TINTS.dusk'
const KUTIL = 'export const tintFor = () => COURSE_TINTS.dusk /* skinmut */'
let skinmutat = false
if (args.includes('--mutate-skin')) {
    const ksrc = readFileSync(SCENE, 'utf8')
    if (!ksrc.includes(KLINE)) { console.error('MUTATE_SKIN: tintFor law not found — probing stale code.'); process.exit(2) }
    plant(SCENE, ksrc.replace(KLINE, KUTIL))
    skinmutat = true
    console.log('  ..    mutated: every course wears the dusk skin — the per-course skin gates MUST report FAILs')
    process.on('exit', () => {
        if (skinmutat) {
            pull(SCENE)
            console.log('  ..    skin mutation restored')
        }
    })
}

// #502 item 6 register mutant: Sandbank's engine drops back to the dusk
// pitch — the register ladder gate MUST go red under this run.
const RLINE = 'export const ENGINE_REGISTER = { dusk: 1, dawn: 1.06, noon: 1.12 }'
const RUTIL = 'export const ENGINE_REGISTER = { dusk: 1, dawn: 1.06, noon: 1 } /* regmut */'
let regmutat = false
if (args.includes('--mutate-register')) {
    const rsrc = readFileSync(AUDIO, 'utf8')
    if (!rsrc.includes(RLINE)) { console.error('MUTATE_REGISTER: engine ladder not found — probing stale code.'); process.exit(2) }
    plant(AUDIO, rsrc.replace(RLINE, RUTIL))
    regmutat = true
    console.log('  ..    mutated: Sandbank runs at the dusk register — the ladder gate MUST report a FAIL')
    process.on('exit', () => {
        if (regmutat) {
            pull(AUDIO)
            console.log('  ..    register mutation restored')
        }
    })
}

// #511 item 2 env-wash mutant: flatten every course onto the dusk livery
// reflection — the env-wash gates MUST go red under this run (noon karts
// reflect a sunset they are not standing under).
const ELINE = 'export const envWashFor = (id) => ENV_WASHES[id] || ENV_WASHES.dusk'
const EUTIL = 'export const envWashFor = () => ENV_WASHES.dusk /* envmut */'
let envmutat = false
if (args.includes('--mutate-env')) {
    const esrc = readFileSync(SCENE, 'utf8')
    if (!esrc.includes(ELINE)) { console.error('MUTATE_ENV: envWashFor law not found — probing stale code.'); process.exit(2) }
    plant(SCENE, esrc.replace(ELINE, EUTIL))
    envmutat = true
    console.log('  ..    mutated: every course reflects the dusk wash — the env-wash gates MUST report FAILs')
    process.on('exit', () => {
        if (envmutat) {
            pull(SCENE)
            console.log('  ..    env mutation restored')
        }
    })
}

// #502 item 2 gantry mutant: Sandbank falls back onto the sandstone arch —
// the line-structure gates MUST go red under this run (bowl wears the Gulch's
// landmark again, the exact sameness the item complains about).
const GLINE = "if (T.landmark === 'gantry') return buildGantry(strataMap)"
const GUTIL = "if (false) return buildGantry(strataMap) /* gantrymut */"
let gantrymutat = false
if (args.includes('--mutate-gantry')) {
    const gsrc = readFileSync(SCENE, 'utf8')
    if (!gsrc.includes(GLINE)) { console.error('MUTATE_GANTRY: landmark dispatch not found — probing stale code.'); process.exit(2) }
    plant(SCENE, gsrc.replace(GLINE, GUTIL))
    gantrymutat = true
    console.log('  ..    mutated: Sandbank gets the Gulch arch back — the line-structure gates MUST report FAILs')
    process.on('exit', () => {
        if (gantrymutat) {
            pull(SCENE)
            console.log('  ..    gantry mutation restored')
        }
    })
}

// #1867 dune mutant: Corkscomb falls back onto the sandstone arch — the dune
// gates (no-span, law-sculpted profile, ridge width) MUST report FAILs.
const DLINE = "if (T.landmark === 'dune') return buildDune(strataMap)"
const DUTIL = "if (false) return buildDune(strataMap) /* dunemut */"
let dunemutat = false
if (args.includes('--mutate-dune')) {
    const dsrc = readFileSync(SCENE, 'utf8')
    if (!dsrc.includes(DLINE)) { console.error('MUTATE_DUNE: landmark dispatch not found — probing stale code.'); process.exit(2) }
    plant(SCENE, dsrc.replace(DLINE, DUTIL))
    dunemutat = true
    console.log('  ..    mutated: Corkscomb gets the Gulch arch back — the dune gates MUST report FAILs')
    process.on('exit', () => {
        if (dunemutat) {
            pull(SCENE)
            console.log('  ..    dune mutation restored')
        }
    })
}

// #1867 windmill mutant: Dry Lake loses its windmill — the wheel/vane/pad
// gates and the lateral-clearance gate MUST report FAILs.
const WMLINE = "if (T.landmark === 'windmill') return buildWindmill(strataMap)"
const WMUTIL = "if (false) return buildWindmill(strataMap) /* wmmut */"
let wmmutat = false
if (args.includes('--mutate-windmill')) {
    const wsrc = readFileSync(SCENE, 'utf8')
    if (!wsrc.includes(WMLINE)) { console.error('MUTATE_WINDMILL: landmark dispatch not found — probing stale code.'); process.exit(2) }
    plant(SCENE, wsrc.replace(WMLINE, WMUTIL))
    wmmutat = true
    console.log('  ..    mutated: Dry Lake gets the Gulch arch back — the windmill gates MUST report FAILs')
    process.on('exit', () => {
        if (wmmutat) {
            pull(SCENE)
            console.log('  ..    windmill mutation restored')
        }
    })
}

// #502 item 3 brake-cue mutant: Sandbank loses its Bus Stop braking cue —
// the barrier gates MUST go red under this run (the double-kink is silent
// again, the exact readability gap the item complains about).
const CUELINE = "if (!T.brakeCue) return []"
const CUEUTIL = "if (true) return [] /* brakemut */"
let brakemutat = false
if (args.includes('--mutate-brakecue')) {
    const bsrc = readFileSync(SCENE, 'utf8')
    if (!bsrc.includes(CUELINE)) { console.error('MUTATE_BRAKECUE: brakeCue def not found — probing stale code.'); process.exit(2) }
    plant(SCENE, bsrc.replace(CUELINE, CUEUTIL))
    brakemutat = true
    console.log('  ..    mutated: the Bus Stop cue is gone — the barrier gates MUST report FAILs')
    process.on('exit', () => {
        if (brakemutat) {
            pull(SCENE)
            console.log('  ..    brake-cue mutation restored')
        }
    })
}

// #718 floor mutant: pin the sand floor back to the flat dusk plane — the
// floor-vs-elevation gates MUST go red under this run.
const FLRLINE = 'export const courseFloorY = () => Math.min(FLOOR_DUSK, asphaltMinY() - FLOOR_MARGIN)'
const FLRLINE_UTIL = 'export const courseFloorY = () => FLOOR_DUSK /* floormut */'
let floormutat = false
if (args.includes('--mutate-floor')) {
    const fsrc = readFileSync(SCENE, 'utf8')
    if (!fsrc.includes(FLRLINE)) { console.error('MUTATE_FLOOR: floor law not found — probing stale code.'); process.exit(2) }
    plant(SCENE, fsrc.replace(FLRLINE, FLRLINE_UTIL))
    floormutat = true
    console.log('  ..    mutated: the floor is the flat -1.5 plane again — the #718 gates MUST report FAILs')
    process.on('exit', () => {
        if (floormutat) {
            pull(SCENE)
            console.log('  ..    floor mutation restored')
        }
    })
}

// #8572 rival-voice mutant: kill the proximity curve — rival voices stop
// attenuating and never fade to silence. The law gates MUST go red.
const VOICELINE = 'return { vol: Math.min(vol, RIVAL_BOOST.maxVol) * prox, far: dist > RIVAL_BOOST.near }'
let voicemutat = false
if (args.includes('--mutate-voice')) {
    const vsrc = readFileSync(SIM, 'utf8')
    if (!vsrc.includes(VOICELINE)) { console.error('MUTATE_VOICE: rival-voice law not found — probing stale code.'); process.exit(2) }
    plant(SIM, vsrc.replace(VOICELINE, 'return { vol, far: false } /* voicemut */'))
    voicemutat = true
    console.log('  ..    mutated: rival voices are unattenuated and never fade — the #8572 law gates MUST report FAILs')
    process.on('exit', () => {
        if (voicemutat) {
            pull(SIM)
            console.log('  ..    rival-voice mutation restored')
        }
    })
}

// #8572 rival-sink mutant: lift the nearest-two stacking cap — a six-wide
// scrape would stack every rival voice at once. The sink pin MUST go red.
const SLICELINE = 'for (const d of distant.slice(0, 2))'
let rsinkmutat = false
if (args.includes('--mutate-rivalsink')) {
    const rsrc = readFileSync(SHARD, 'utf8')
    if (!rsrc.includes(SLICELINE)) { console.error('MUTATE_RIVERSINK: stacking cap not found — probing stale code.'); process.exit(2) }
    plant(SHARD, rsrc.replace(SLICELINE, 'for (const d of distant.slice(0, 99))'))
    rsinkmutat = true
    console.log('  ..    mutated: the stacking cap is gone — the #8572 sink pin MUST report a FAIL')
    process.on('exit', () => {
        if (rsinkmutat) {
            pull(SHARD)
            console.log('  ..    rival-sink mutation restored')
        }
    })
}

// #5780 rubber mutant: kill the delta-path alpha in foldRubber so carved
// cells never reach the DataTexture — the rubber census gates MUST go red.
const RUBLINE = 'const a = Math.min(1, RUBBER.k * d * rutTexel(tx, ty, d))'
const RUBUTIL = 'const a = 0 /* rubbermut */'
let rubbermutat = false
if (args.includes('--mutate-rubber')) {
    const rsrc = readFileSync(SHARD, 'utf8')
    if (!rsrc.includes(RUBLINE)) { console.error('MUTATE_RUBBER: fold alpha line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, rsrc.replace(RUBLINE, RUBUTIL))
    rubbermutat = true
    console.log('  ..    mutated: drift rubber never folds onto the texture — the #5780 census gates MUST report a FAIL')
    process.on('exit', () => {
        if (rubbermutat) {
            pull(SHARD)
            console.log('  ..    rubber mutation restored')
        }
    })
}

// ---------------------------------------------------------------- geometry
console.log('track geometry (the HD rebuild of the Gulch):')
const { stats, bounds, geos } = trackGeometryStats()
ok(bounds.offMin >= 220 && (bounds.topMax - bounds.elevMax) <= 3.6, `walls sit set back outside the sim clamp (${bounds.offMin}px >= 220px > ${bounds.simClampPx}px) and under the sightline (${(bounds.topMax - bounds.elevMax).toFixed(2)}u above the highest road)`)
const ring = (TRACK.N + 1) * 2
ok(stats.road.verts === ring, `road ribbon is a closed ring (${ring} verts)`)
ok(stats.road.nan === 0 && stats.wallL.nan === 0 && stats.plateauR.nan === 0, 'no NaN anywhere in the track bands')

// #542: the horizon furniture must ring EVERY course — when the world grew,
// the old fixed ring left the karts driving under the mesas. Nothing that is
// not the track may reach into the camera corridor (mesa footprints, spires).
console.log('camera corridor (#542):')
for (const c of COURSES) {
    selectCourse(c.id)
    const audit = cameraCorridorAudit()
    const extra = audit.violations.length ? ` (${audit.violations.length} intrusions, worst ${JSON.stringify(audit.violations.sort((a, b) => a.clearance - b.clearance)[0])})` : ''
    ok(audit.violations.length === 0, `${c.id}: ${audit.mesaCount} mesas + ${audit.sceneryCount} scenery items clear the corridor${extra}`)
}
selectCourse('gulch')

// #518: the road is NOT flat — it follows the course height profile, and every
// band (kerb, gutter, wall foot/top, plateau) hangs off the same profile at the
// same point index, so the terrain meets the road all the way round.
const yAt = (geo, i, v) => geo.getAttribute('position').getY(i * 2 + v)
// #530: the road ROLLS about its tangent through the banked sweeps (scene.js
// roadGeo) — the centreline still rides the #518 profile exactly, only the two
// edges move, symmetric about it. Every "road height" reference below is the
// centre, so the wall/foot/rim invariants read the true road level, not a lean.
const roadC = (i) => (yAt(geos.road, i, 0) + yAt(geos.road, i, 1)) / 2
{
    const S = 1 / 60
    let dev = 0
    let hangBad = 0; let footBad = 0; let rimBad = 0
    let minDev = Infinity; let maxDev = -Infinity
    const N = TRACK.N
    for (let i = 0; i < N; i++) {
        const ry = roadC(i)
        dev = Math.max(dev, Math.abs(ry - (TRACK.pts[i].h * S + 0.06)))
        const lift = yAt(geos.wallL, i, 1) - ry
        if (lift < 1.4 || lift > 3.7) hangBad++
        if (yAt(geos.wallL, i, 0) >= ry) footBad++
        if (yAt(geos.plateauL, i, 1) <= ry) rimBad++
        maxDev = Math.max(maxDev, lift)
        minDev = Math.min(minDev, lift)
    }
    ok(dev < 1e-6, `road centreline rides the #518 profile point for point (max dev ${dev.toExponential(1)}u — the #530 roll is symmetric about it)`)
    ok((stats.road.maxY - stats.road.minY) >= 0.9 * (bounds.elevMax - bounds.elevMin),
        `the road goes up and down: ${stats.road.minY.toFixed(2)}..${stats.road.maxY.toFixed(2)}u across the lap`)
    ok(hangBad === 0, `cliff walls ride the profile too — every section stands ${minDev.toFixed(2)}..${maxDev.toFixed(2)}u over the road under it`)
    ok(footBad === 0, 'wall bases stay under the road at every point (no floating cliffs, elevated or not)')
    ok(rimBad === 0, 'plateau rim stays above the road at every point (scenery has ground)')
    ok(bounds.maxGrade <= 0.0951, `grades stay arcade-steep, not stunt-steep (max ${bounds.maxGrade.toFixed(3)})`)
}
// #530: the surface roll. Through the bowl the road ribbon rolls about its
// tangent — the outside edge sits 2·ROAD_R·tan(bank) above the inside (scene.js
// roadGeo), so a bowl reads banked and a flat canyon stays flat. Pinned against
// the banking law itself: Sandbank (the high-bank course) must measure it, and a
// flat road (revert roadGeo) reads exactly 0 and goes red.
{
    const S = 1 / 60
    let lawMax = 0; let rollMax = 0
    selectCourse('sandbank')
    const g2 = trackGeometryStats().geos
    const N2 = TRACK.N
    for (let i = 0; i < N2; i++) {
        lawMax = Math.max(lawMax, 2 * TRACK.ROAD_R * S * Math.abs(Math.tan(TRACK.pts[i].bank)))
        rollMax = Math.max(rollMax, Math.abs(yAt(g2.road, i, 0) - yAt(g2.road, i, 1)))
    }
    selectCourse('gulch')
    ok(lawMax > 0.1, `#530 banking law is non-trivial on Sandbank (law max ${lawMax.toFixed(3)}u)`)
    ok(Math.abs(rollMax - lawMax) < 0.02, `#530 surface roll matches the banking law (measured ${rollMax.toFixed(3)}u vs law ${lawMax.toFixed(3)}u; a flat road reads 0)`)
}
// #530 item 2: the crest/dip law. `p.crest`/`p.dip` ride the grade sign flip so
// the HD camera can punch its FOV over a brow and sink it in a dip. Pinned three
// ways, on every course: (a) the attached lane equals the exported law recomputed
// from the live points (drop the build's crest assignment -> undefined -> red);
// (b) both lanes have a real peak (a course with no elevation has no feature);
// (c) the strongest crest sits where the grade genuinely flips up->down (a brow),
// and the strongest dip where it flips down->up — the camera move tracks terrain,
// not noise. Mutating crestDipLaw to flat reds every peak + flip gate.
console.log('crest/dip elevation feel (#530 item 2):')
{
    const win = 6
    const avg = (pts, i, sgn) => { let m = 0; for (let w = 1; w <= win; w++) m += pts[(i + sgn * w + pts.length) % pts.length].grade; return m / win }
    for (const id of ['gulch', 'sandbank', 'corkscomb']) {
        selectCourse(id)
        const pts = TRACK.pts; const N = TRACK.N
        const law = crestDipLaw(pts)
        let bad = 0
        for (let i = 0; i < N; i++) if (pts[i].crest !== law.crest[i] || pts[i].dip !== law.dip[i]) bad++
        ok(bad === 0, `${id}: p.crest/p.dip equal the crestDipLaw output (${bad} mismatches; a build that drops the lane reads NaN)`)
        ok(TRACK.crestPeak > 0 && TRACK.dipPeak > 0, `${id}: has both a crest (peak ${TRACK.crestPeak.toFixed(4)}) and a dip (peak ${TRACK.dipPeak.toFixed(4)})`)
        let ci = 0, di = 0
        for (let i = 1; i < N; i++) { if (pts[i].crest > pts[ci].crest) ci = i; if (pts[i].dip > pts[di].dip) di = i }
        ok(pts[ci].crest > 0.5 && avg(pts, ci, -1) > 0 && avg(pts, ci, 1) < 0,
            `${id}: strongest crest sits on a real brow (grade ${avg(pts, ci, -1).toFixed(3)} -> ${avg(pts, ci, 1).toFixed(3)})`)
        ok(pts[di].dip > 0.5 && avg(pts, di, -1) < 0 && avg(pts, di, 1) > 0,
            `${id}: strongest dip sits on a real bottom (grade ${avg(pts, di, -1).toFixed(3)} -> ${avg(pts, di, 1).toFixed(3)})`)
        ok(ci !== di, `${id}: crest and dip are distinct features (idx ${ci} vs ${di})`)
    }
    selectCourse('gulch')
}
// #530 item 2 (crest-lip dust): a kart flying over a brow kicks a short plume
// off the lip, so the break the #757 FOV dip implies is visible in the world.
// The emission is driven by the pure crestDust law (track.js), pinned here two
// ways — (a) the law's behaviour: nothing below the brow threshold or below the
// speed floor, monotone in both crest strength and speed, peaking at 1 on the
// brow at speed; (b) it is live on the shipped tracks: at each course's
// strongest crest the plume fires hard, at the strongest dip it stays nil (a
// bottom is not a lip), and the plume is brow-localised, not everywhere.
// Forcing crestDust -> 0 reds the monotone/peak gates and every live-course
// plume gate; flipping the speed term reds the speed-monotone gate.
console.log('crest-lip dust plume (#530 item 2):')
{
    ok(crestDust(0, 8) === 0 && crestDust(0.34, 8) === 0, 'no plume below the brow threshold (weak crest reads 0)')
    ok(crestDust(1, 1.5) === 0 && crestDust(1, 1) === 0, 'a crawling kart kicks nothing (speed at/below the floor reads 0)')
    ok(crestDust(1, 8) > crestDust(0.6, 8) && crestDust(0.6, 8) > crestDust(0.36, 8) && crestDust(0.36, 8) > 0,
        `plume grows with crest strength (0.36->${crestDust(0.36, 8).toFixed(3)}, 0.6->${crestDust(0.6, 8).toFixed(3)}, 1->${crestDust(1, 8).toFixed(3)})`)
    ok(crestDust(0.8, 8) > crestDust(0.8, 3) && crestDust(0.8, 3) > crestDust(0.8, 1.6) && crestDust(0.8, 1.6) > 0,
        `plume grows with speed (1.6->${crestDust(0.8, 1.6).toFixed(3)}, 3->${crestDust(0.8, 3).toFixed(3)}, 8->${crestDust(0.8, 8).toFixed(3)})`)
    ok(crestDust(1, 8) <= 1.0001 && crestDust(1, 8) >= 0.99, `brow at speed is a full plume (${crestDust(1, 8).toFixed(3)})`)
    const RACE_V = 7
    for (const id of ['gulch', 'sandbank', 'corkscomb']) {
        selectCourse(id)
        const pts = TRACK.pts; const N = TRACK.N
        let ci = 0, di = 0
        for (let i = 1; i < N; i++) { if (pts[i].crest > pts[ci].crest) ci = i; if (pts[i].dip > pts[di].dip) di = i }
        ok(crestDust(pts[ci].crest, RACE_V) > 0.5,
            `${id}: plume fires hard at the strongest brow (crest ${pts[ci].crest.toFixed(3)} -> intensity ${crestDust(pts[ci].crest, RACE_V).toFixed(3)})`)
        ok(crestDust(pts[di].crest, RACE_V) < 0.15,
            `${id}: no plume at the strongest dip (a bottom is not a lip: intensity ${crestDust(pts[di].crest, RACE_V).toFixed(3)})`)
        let live = 0
        for (let i = 0; i < N; i++) if (crestDust(pts[i].crest, RACE_V) > 0.05) live++
        ok(live > 0 && live < N * 0.5, `${id}: plume is brow-localised (${live}/${N} points kick at race speed)`)
    }
    selectCourse('gulch')
}
// #530 item 4: the ?ref=1 debug overlay — the traced real-map centerline
// (reference.js) fitted onto the shipped circuit. On a referenced course it
// must draw ≥200 finite points that hug the shipped centerline (<4% of the
// bbox span on average) and pick direct over mirror-x alignment (the layouts
// were authored on the un-mirrored map — cometcheck's own rule). Gulch has
// no traced map, so the overlay stays null there. Mutating refOverlayStats
// to return null reds every gate in this block.
console.log('reference overlay (#530 item 4):')
{
    ok(refOverlayStats('gulch') === null, 'gulch has no traced reference — overlay stays null')
    for (const id of ['sandbank', 'corkscomb']) {
        selectCourse(id)
        const ro = refOverlayStats()
        if (!ro) { ok(false, `${id}: overlay stats missing`); continue }
        let nan = 0
        for (let k = 0; k < ro.coords.length; k++) if (!Number.isFinite(ro.coords[k])) nan++
        ok(nan === 0 && ro.count >= 200, `${id}: overlay draws ${ro.count} finite points (NaN ${nan})`)
        ok(ro.meanPx > 0 && ro.meanPx / ro.spanPx <= 0.04, `${id}: overlay hugs the shipped centerline (mean ${ro.meanPx.toFixed(1)}px = ${(100 * ro.meanPx / ro.spanPx).toFixed(2)}% of span)`)
        ok(ro.mirror === false, `${id}: direct alignment beats mirror-x (authored on the un-mirrored map)`)
    }
    selectCourse('gulch')
}
// #530 item 2: the run-off/kerb ribs follow the MEASURED map bands (bands.js ←
// comet-bands.mjs) instead of uniform rings. Pinned three ways per traced
// course: the per-side wall offsets and kerb depths vary corner to corner (a
// constant ring reads std 0), the two sides disagree (the maps paint asymmetric
// escapes — Daytona's banking), and the offsets equal the law recomputed from
// bands.js directly (consumption: ignoring the file drops the equality). The
// Gulch has no traced map: it must stay the exact constant ring it was.
// Mutating bandRatioAt to return null reds every banded gate below.
console.log('measured run-off bands (#530 item 2):')
{
    selectCourse('gulch')
    {
        const b = trackGeometryStats().band
        ok(b.has === false, 'gulch has no traced map — band law reports no band')
        ok(b.offStdL === 0 && b.offStdR === 0 && b.asymMean === 0, 'gulch run-off stays the constant fallback ring (std 0, sides equal)')
        ok(b.kerbMin === 12 && b.kerbMax === 12, 'gulch kerb stays the uniform 12px fallback')
    }
    for (const id of ['sandbank', 'corkscomb']) {
        selectCourse(id)
        const b = trackGeometryStats().band
        // #1865: a lost band context must read as a FAIL, not a TypeError —
        // #1498 gave bandContext() an id param and this audit stopped seeing
        // the map; the fix is `bandContext(T.id)` in scene.js, this guard is
        // the tripwire that names the failure instead of crashing the suite.
        if (!b || b.has !== true) {
            ok(false, `${id}: band law inactive — audit sees no traced map (band=${b ? 'has=' + b.has : 'null'})`)
            continue
        }
        ok(b.spanPx > 1000, `${id}: band law active (map span ${b.spanPx.toFixed(0)}px)`)
        ok(b.offStdL > 15 && b.offStdR > 15, `${id}: run-off width varies corner to corner (std L ${b.offStdL.toFixed(1)}px, R ${b.offStdR.toFixed(1)}px; a constant ring reads 0)`)
        ok(b.asymMean > 10, `${id}: the two sides disagree — asymmetric escapes read from the map (mean Δ ${b.asymMean.toFixed(1)}px)`)
        ok(b.kerbMin >= 8 && b.kerbMax <= 18 && b.kerbMax - b.kerbMin > 2, `${id}: kerb depth tracks the band (${b.kerbMin.toFixed(1)}..${b.kerbMax.toFixed(1)}px)`)
        // #1865: this gate read ≥170 for ALL sides, an assumption from the
        // pre-#1498 HD law that never ran against real values (the dead
        // bandContext crashed the suite before it). The live law (track.js
        // wallLatAt) is 220..300px OUTSIDE bends and the #542 evolute cap
        // max(48, Rloc−48) INSIDE — a hairpin inside is a tight circle by
        // design. Pin the real law: outside spread, inside cap, per side.
        let outLo = Infinity; let outHi = -Infinity; let capBad = 0
        for (let i = 0; i < TRACK.N; i++) {
            const p = TRACK.pts[i]
            for (const side of [-1, 1]) {
                const w = side > 0 ? b.offR[i] : b.offL[i]
                if (p.k * side <= 0) { outLo = Math.min(outLo, w); outHi = Math.max(outHi, w) }
                else {
                    const Rloc = Math.abs(p.k) > 1e-9 ? 1 / Math.abs(p.k) : Infinity
                    if (w < 48 - 1e-9 || w > Math.max(48, Rloc - 48) + 1e-9) capBad++
                }
            }
        }
        ok(outLo >= 220 - 1e-9 && outHi <= 300 + 1e-9, `${id}: outside bends stay 220..300px (${outLo.toFixed(0)}..${outHi.toFixed(0)}px: floor 220 run-off, ≤300 prop clearance)`)
        ok(capBad === 0, `${id}: hairpin insides obey the #542 evolute cap max(48, Rloc−48) (${capBad} cap breaks)`)
        // consumption pin: recompute the offsets from bands.js + the documented
        // law and require they match what the geometry actually used.
        const braw = BANDS[id]
        const med = (arr) => [...arr].sort((u, v) => u - v)[Math.floor(arr.length / 2)]
        let pinBad = 0
        for (let i = 0; i < TRACK.N; i++) {
            for (const side of [-1, 1]) {
                const arr = side > 0 ? braw.right : braw.left
                const at = (k) => {
                    const u = (((k / TRACK.N) % 1) + 1) % 1
                    const x = u * arr.length
                    const i0 = Math.floor(x) % arr.length
                    return arr[i0] + (arr[(i0 + 1) % arr.length] - arr[i0]) * (x - Math.floor(x))
                }
                const r = Math.min(1.7, Math.max(0.7, (at(i - 2) + at(i) + at(i + 2)) / (3 * med(side > 0 ? braw.right : braw.left))))
                const p = TRACK.pts[i]
                let w = Math.min(300, Math.max(220, 220 * r))
                // #1865: re-pin to the live #1498/#542 bend law (track.js
                // wallLatAt) — the old max(170, min(w, R·0.8)) line was the
                // pre-#1498 HD law and mismatched every hairpin inside.
                const Rloc = Math.abs(p.k) > 1e-9 ? 1 / Math.abs(p.k) : Infinity
                if (p.k * side > 0) w = Math.min(w, Math.max(48, Rloc - 48))
                const off = side > 0 ? b.offR[i] : b.offL[i]
                const kerb = side > 0 ? b.kerbR[i] : b.kerbL[i]
                if (Math.abs(off - w) > 1e-6) pinBad++
                if (Math.abs(kerb - Math.min(18, Math.max(8, 12 * r))) > 1e-6) pinBad++
            }
        }
        ok(pinBad === 0, `${id}: wall/kerb offsets equal bands.js recomputed through the law (${pinBad} mismatches)`)
    }
    selectCourse('gulch')
}
ok(stats.wallL.maxY >= 1.5 && stats.wallR.maxY >= 1.5, 'cliff walls rise over the road')
ok(stats.kerbL.verts === ring && stats.gutterR.verts === ring, 'kerb + gutter rings cover the full lap')
const kart = buildKart(0x20b8dc, '#fff')
ok(kart.children.length >= 10 && kart.userData.wheels.length === 2, `buggy assembled: ${kart.children.length} parts, steerable front axles`)
ok(kart.userData.wheelDefs && kart.userData.wheelDefs.length === 4, 'fallback buggy exposes all four wheel rig nodes')

// ------------------------------------------------------ kart feel (#478 item 3)
console.log('kart feel (#478 item 3 — spin blur, driver, nose art, landing squash):')
{
    // fresh import with a cache-buster: --mutate-spin rewrites scene.js AFTER
    // the top-level import cached it — read the on-disk laws, not the cache.
    const SC = await import('file://' + SCENE + '?t=' + Date.now())
    const { spinBlurAt, landingSquash, buildNoseArt, buildDriver, decorateBuggy, BRAKE_IDLE } = SC
    // spin blur law: 0 at rest/trot, 1 at top speed, monotonic
    ok(spinBlurAt(0) === 0 && spinBlurAt(2.5) === 0, 'wheels are crisp below the trot threshold (blur 0)')
    ok(spinBlurAt(8.6) === 1, `blur fully merges the spokes at top speed (${spinBlurAt(8.6)})`)
    let mono = true; let prevB = -1
    for (let v = 0; v <= 9; v += 0.5) { const b = spinBlurAt(v); if (b < prevB) mono = false; prevB = b }
    ok(mono, 'blur increases monotonically with speed (no popping)')

    // landing squash law: crest-drop at speed compresses; steady/level/slow never do
    ok(landingSquash(0.08, -0.08, 8) > 0.05, `crest-drop at speed loads the suspension (${landingSquash(0.08, -0.08, 8).toFixed(3)})`)
    ok(landingSquash(0.08, -0.08, 8) <= 0.16, 'squash is capped — the kart never pancakes')
    ok(landingSquash(0.05, 0.05, 8) === 0, 'steady slope carries no landing load')
    ok(landingSquash(-0.05, -0.08, 8) === 0, 'driving downhill is not a landing')
    ok(landingSquash(0.08, -0.08, 1) === 0, 'a crest at walking pace unloads nothing (squash needs speed)')
    ok(kart.userData.spinMats && kart.userData.spinMats.sharp && kart.userData.spinMats.ghost, 'fallback buggy carries the spoke blur material pair')
    ok(kart.userData.wheelDefs.every((wd) => wd.meshes.length === 3), 'every wheel rolls tire + sharp spokes + ghost spokes as one list')
    ok(kart.userData.noseArt && kart.userData.noseArt.children.length > 0, 'fallback buggy carries nose art beyond the stripe')

    // nose art: four distinct motifs + wraparound
    const art0 = buildNoseArt('#fff', 0); const art1 = buildNoseArt('#fff', 1)
    const art2 = buildNoseArt('#fff', 2); const art3 = buildNoseArt('#fff', 3)
    const z0 = art0.children[0].position.z; const z1 = art1.children[0].position.z
    const z2 = art2.children[0].position.z; const z3 = art3.children[0].position.z
    ok(new Set([z0, z1, z2, z3]).size === 4, 'the four livery motifs place their first mark differently (drivers read as distinct entries)')
    ok(art2.children.length === 2 && Math.sign(art2.children[0].position.x) === -Math.sign(art2.children[1].position.x), 'variant 2 is twin side lines, mirrored')
    ok(buildNoseArt('#fff', 4).children.length === art0.children.length, 'variant wraps 4→0 (seven karts mod four still art every kart)')

    // driver: five parts, arms ahead of the torso (reaching the wheel)
    const drv = buildDriver('#dff4fa')
    ok(drv.children.length === 5 && drv.userData.parts.join() === 'head,visor,torso,armL,armR', `driver mounted: ${drv.userData.parts.join('/')}`)
    const [dHead, , dTorso, dArmL, dArmR] = drv.children
    ok(dArmL.position.z > dTorso.position.z && dArmR.position.z > dTorso.position.z, 'arms reach forward of the torso')
    ok(Math.sign(dArmL.position.x) === -1 && Math.sign(dArmR.position.x) === 1, 'left/right arms on their own sides')
    ok(dHead.position.y > dTorso.position.y, 'the head sits above the torso')

    // the authored buggy gets the same rig: spokes join the roll list per wheel
    const mockRoot = new THREE.Group()
    mockRoot.name = 'DuneBuggy'
    for (const nm of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
        const wn = new THREE.Group(); wn.name = nm
        wn.position.set(nm.endsWith('R') ? 0.7 : -0.7, 0.35, nm.includes('FL') || nm.includes('FR') ? 1.1 : -1.1)
        wn.matrixAutoUpdate = false
        wn.matrix.set(...(nm.endsWith('FR') ? [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]))
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 12), new THREE.MeshStandardMaterial({ name: 'Tire_Black' }))
        wn.add(tire)
        mockRoot.add(wn)
    }
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 3), new THREE.MeshStandardMaterial({ name: 'Paint_Orange' }))
    chassis.name = 'Chassis_light'; mockRoot.add(chassis)
    const tailM = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.03), new THREE.MeshStandardMaterial({ name: 'Taillight_Red' }))
    tailM.name = 'Chassis_tail'; mockRoot.add(tailM)
    const trimM = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 2.6), new THREE.MeshStandardMaterial({ name: 'Accent_Yellow' }))
    trimM.name = 'Chassis_accent'; mockRoot.add(trimM)
    const dec = decorateBuggy(mockRoot, 0x20b8dc, '#dff4fa')
    ok(dec.wheels.length === 4 && dec.wheels.every((w) => w.meshes.length === 3), 'GLB path: every wheel rolls tire + sharp + ghost spokes (spokes joined the rig)')
    ok(!!dec.spinMats && dec.spinMats.sharp.opacity === 1 && dec.spinMats.ghost.opacity === 0, 'GLB path starts crisp (ghost hidden until speed)')
    ok(!!dec.brakeMat && dec.brakeMat.emissiveIntensity === BRAKE_IDLE && BRAKE_IDLE > 0.1, `taillight arms at idle glow ${dec.brakeMat && dec.brakeMat.emissiveIntensity} (lamps, not off-black)`)
    const trimMat = trimM.material
    ok(trimMat.emissiveIntensity > 0.1 && trimMat.emissive.getHexString() === new THREE.Color('#dff4fa').getHexString(), 'accent trim glows in its own livery colour (5-second rival recognition)')

    // the shell drives all three laws in the live loop
    const SHARD_SRC = readFileSync(SHARD, 'utf8')
    ok(SHARD_SRC.includes('spinBlurAt(k.v)') && SHARD_SRC.includes('landingSquash(') && SHARD_SRC.includes('buildDriver('), 'index.jsx drives blur, squash and the driver in the live loop')
}

// ------------------------------------------------ dune buggy model + heading (#477)
// Jon's authored GLB drives the car now. Two facts must hold on the REAL bytes,
// not on a mock: the model's nose is +Z, and the sim-heading -> yaw law points
// it down the road (the old −a pointed it sideways — Jon's bug).
console.log('dune buggy model + heading law (#477):')
{
    // #637 moved the shelf under public/models/ — the old games/ path is gone.
    const glbPath = resolve(HERE, '../public/models/vehicles/dune_buggy.glb')
    const bytes = readFileSync(glbPath)
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    let off = 12; let gj = null
    while (off + 8 <= bytes.length) {
        const len = dv.getUint32(off, true); const type = dv.getUint32(off + 4, true)
        if (type === 0x4e4f534a) { gj = JSON.parse(bytes.subarray(off + 8, off + 8 + len).toString('utf8')); break }
        off += 8 + len
    }
    ok(!!gj, 'dune_buggy.glb is a readable glTF binary')
    const nodeByName = {}; for (const n of (gj.nodes || [])) nodeByName[n.name] = n
    const matNames = (gj.materials || []).map((m) => m.name)
    ok(!!nodeByName.DuneBuggy && ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].every((w) => nodeByName[w]), 'rig has a root + the four named wheel pivots')
    ok(['Paint_Orange', 'Taillight_Red', 'Light_Emissive'].every((mt) => matNames.includes(mt)), 'paint + taillight + headlight materials present (per-rival recolour target exists)')
    const acc = (name, attr) => gj.accessors[gj.meshes[nodeByName[name].mesh].primitives[0].attributes[attr]]
    ok(acc('Chassis_light', 'POSITION').max[2] > acc('Chassis_tail', 'POSITION').max[2], `nose points +Z (headlights z=${acc('Chassis_light', 'POSITION').max[2].toFixed(2)} ahead of tailgate z=${acc('Chassis_tail', 'POSITION').max[2].toFixed(2)})`)

    // heading law: rotating the local nose (+Z) by kartYaw(a) lands on the sim
    // travel direction (cos a, sin a) in world (X,Z).
    let maxErr = 0
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const nose = [Math.sin(kartYaw(a)), Math.cos(kartYaw(a))]
        maxErr = Math.max(maxErr, Math.hypot(nose[0] - Math.cos(a), nose[1] - Math.sin(a)))
    }
    ok(maxErr < 1e-9, `heading law kartYaw(a) points the nose along (cos a, sin a) (max err ${maxErr.toExponential(1)})`)
    ok(Math.abs(kartYaw(0) - Math.PI / 2) < 1e-9, 'kartYaw(0) = π/2 (guards the reverted −a / sideways regression)')

    // wheel signs are derived from each pivot's baked matrix, so a future re-export
    // with different flips fails here. R = rotation 3x3 (column-major), side by x.
    const mul3 = (A, B) => A.map((r, i) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]))
    const ap3 = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2])
    const rotOf = (m) => [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]]
    const Ry = (t) => [[Math.cos(t), 0, Math.sin(t)], [0, 1, 0], [-Math.sin(t), 0, Math.cos(t)]]
    const Rx = (t) => [[1, 0, 0], [0, Math.cos(t), -Math.sin(t)], [0, Math.sin(t), Math.cos(t)]]
    const wheels = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].map((nm) => {
        const m = nodeByName[nm].matrix || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
        return { nm, R: rotOf(m), x: m[12], z: m[14], side: Math.sign(m[12]) }
    })
    ok(wheels.every((w) => w.side === 1 || w.side === -1) && wheels.length === 4, 'all four wheels offset to a defined left/right side')
    // forward roll: the tire top (local +Y) must swing toward +Z (world) for every
    // wheel when rolled by roll = +0.2 * side. Proves spin direction is consistent.
    ok(wheels.every((w) => ap3(mul3(w.R, Rx(0.2 * w.side)), [0, 1, 0])[2] > 0), 'roll by side-sign spins every wheel forward (both sides spin alike through the baked flip)')
    // steer: front wheels toe the same way (world forward +Z gains the same-sign X)
    const fronts = wheels.filter((w) => w.z > 0)
    const fwdX = fronts.map((w) => ap3(mul3(w.R, Ry(0.3 * w.side)), [0, 0, 1])[0])
    ok(fronts.length === 2 && fwdX[0] * fwdX[1] > 0 && Math.sign(fwdX[0]) === Math.sign(0.3), 'front wheels steer parallel (side-sign undoes the right-side flip)')
    ok(BUGGY_SCALE > 0.3 && BUGGY_SCALE < 0.8, `buggy scaled to a kart footprint (${BUGGY_SCALE}x its 3.4m body)`)
}

// ------------------------------------------------------ #481 polish round two
// Blob shadow hugs the measured footprint, taillights glow as lamps, exhaust
// flames sit on the chrome outlets, and the front wheels turn far enough.
console.log('buggy polish round two (#481):')
{
    const FB = await import('file://' + SCENE + '?t=' + (Date.now() + 5))
    const sh = FB.makeBlobShadow()
    ok(sh.userData.parts.join() === 'halo,core', `shadow is a two-pass blob (penumbra + core): ${sh.userData.parts.join('/')}`)
    const bb = new THREE.Box3().setFromObject(sh)
    const sL = bb.max.z - bb.min.z; const sW = bb.max.x - bb.min.x
    ok(sL / sW >= 1.6, `blob is an ellipse, not a disc (len ${sL.toFixed(2)}u vs width ${sW.toFixed(2)}u)`)
    ok(Math.abs(sL - FB.BUGGY_FOOT.l) / FB.BUGGY_FOOT.l <= 0.15 && Math.abs(sW - FB.BUGGY_FOOT.w) / FB.BUGGY_FOOT.w <= 0.15,
        `blob tracks the real model footprint (${sL.toFixed(2)}×${sW.toFixed(2)}u vs body ${FB.BUGGY_FOOT.l}×${FB.BUGGY_FOOT.w}u, was a 2.16×1.44 disc)`)
    ok(bb.max.y - bb.min.y < 1e-6, 'shadow blob stays planar (no floating slab)')
    ok(sh.children.every((c) => c.material.transparent && c.material.depthWrite === false), 'blob passes are transparent and never write depth')
    const outs = FB.exhaustOutlets()
    ok(outs.length === 2 && outs[0].x * outs[1].x < 0, 'one exhaust outlet per side')
    ok(outs.every((o) => Math.abs(o.x) >= 0.3 && Math.abs(o.x) <= 0.4), `outlets ride the flank pipes (|x| = ${Math.abs(outs[0].x)}u, replacing the centred 0.2 guess)`)
    ok(outs.every((o) => o.z <= -BUGGY_SCALE * 1.3 && o.z >= -BUGGY_SCALE * 1.7), `outlets at the tailgate, not mid-chassis (z = ${outs[0].z}u)`)
    ok(outs.every((o) => o.y > 0.12 && o.y < 0.35), `outlets at pipe height (y = ${outs[0].y}u)`)
    ok(FB.BRAKE_ON > 1 && FB.BRAKE_ON > FB.BRAKE_IDLE + 1, `brake command is a jump to ${FB.BRAKE_ON} from idle ${FB.BRAKE_IDLE}`)
    ok(FB.STEER_MAX >= 0.55 && FB.STEER_MAX <= 0.8, `steer travel widened to ${FB.STEER_MAX} rad (was 0.45 — stiff against the drift yaw)`)
    const SHARD_SRC2 = readFileSync(SHARD, 'utf8')
    ok(SHARD_SRC2.includes('shadow.rotation.y = kartYaw(k.a)'), 'the blob steers with the kart heading (no fixed-axis disc regression)')
    ok(SHARD_SRC2.includes('BRAKE_ON : BRAKE_IDLE'), 'the live loop drives idle↔brake on the lamps')
    ok(SHARD_SRC2.includes('* STEER_MAX'), 'the live loop steers by the shared STEER_MAX constant')
}

const pool = makePool(10, 0.2)
pool.spawn(0, 0.2, 0, 0.01, 0, 0, 5, 0xffffff)
pool.spawn(0, 0.2, 0, 0.01, 0, 0, 5, 0xffffff)
pool.step(0); pool.step(0)
ok(pool.aliveCount === 2, 'particle pool spawns and ages')
pool.step(0); pool.step(0); pool.step(0); pool.step(0)
ok(pool.aliveCount === 0, 'particle pool retires dead particles')

// ------------------------------------------------ #9952: WebGPU quad fallback
// The r180 WebGPU backend drops Points topology downstream of the material
// conversion (bisect e6107b6: meshes survive, ?nopost=1 clears the TSL chain),
// so on that backend the pools and the star field draw camera-facing quads
// instead. These prove the fallback machinery headless: same sim surface,
// billboard geometry, the point-parity size law, the park law, the wiring.
console.log('WebGPU quad fallback (#9952 — quads replace Points on the WebGPU backend):')
{
    const QR = await import('file://' + SCENE + '?t=' + (Date.now() + 5))
    const { makePool: mpQ, makeBillboardQuadGeometry: bgQ } = QR
    const g4 = bgQ(4)
    ok(g4.geo.index.count === 24 && g4.geo.getAttribute('uv').count === 16, 'billboard geometry: 4 verts per particle, two triangles per quad, one full UV set per quad')
    const qp = mpQ(6, 0.3)
    ok(qp.quads && qp.quads.isMesh && qp.quads.material.isMeshBasicMaterial, 'the pool builds a MeshBasicMaterial quad object beside its Points (draws on every backend)')
    qp.points.material.blending = THREE.NormalBlending
    qp.useQuads(true)
    ok(qp.quads.material.blending === THREE.NormalBlending && qp.quads.material.map === qp.points.material.map, 'useQuads mirrors the points material at switch time (dust NormalBlending rides the swap — no black-dot flash)')
    qp.spawn(0, 0.2, 0, 0.01, 0, 0, 4, 0xffffff)
    qp.step(0, -1)
    ok(qp.aliveCount === 1, 'quad mode shares the sim surface (spawn/step/aliveCount unchanged)')
    const QP = qp.quads.geometry.getAttribute('position')
    let loZ = 1e9; let hiZ = -1e9
    for (let i = 0; i < 4; i++) { loZ = Math.min(loZ, QP.getZ(i)); hiZ = Math.max(hiZ, QP.getZ(i)) }
    ok(hiZ - loZ < 1e-6 && QP.getX(1) - QP.getX(0) > 0.01, `a live particle is a screen-facing square (depth spread ${(hiZ - loZ).toExponential(1)}, X span ${(QP.getX(1) - QP.getX(0)).toFixed(3)})`)
    // the parity law: a point of size s covers s·(H/2)/d device px; a
    // camera-facing quad of world height h covers h·H/(2·d·tan(fov/2)) —
    // equal for h = s·tan(fov/2), so the quads fall off with distance exactly
    // like the point path they replace.
    const camQ = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100)
    qp.step(0, -1, camQ)
    const expect = 0.3 * Math.tan(30 * Math.PI / 180)
    const spanX = QP.getX(1) - QP.getX(0)
    ok(Math.abs(spanX - expect) < 1e-6, `quad world height = size·tan(fov/2) — the point-parity law (${spanX.toFixed(4)} vs ${expect.toFixed(4)})`)
    qp.clear()
    let parked = true
    for (let i = 0; i < 24; i++) if (QP.getY(i) > -9998) parked = false
    ok(qp.aliveCount === 0 && parked, 'clear() parks every quad vertex below the floor (#8572 law rides the fallback)')
    const SRCQ = readFileSync(SHARD, 'utf8')
    ok(SRCQ.includes("if (backendName === 'webgpu') enableQuadFallback()"), 'the shell swaps the pools to quads only when the backend resolves to WebGPU (WebGL2 keeps the point path)')
    ok(SRCQ.includes('makeBillboardQuadGeometry('), 'the star field builds its quad fallback beside the points')
}

// ------------------------------------------------ gold streaks (#478 item 4)
// Gold sparks are camera-aligned streak QUADS, not tripled points: each dash
// billboards onto the camera plane with its long axis along the velocity there.
console.log('gold streaks (#478 item 4 — camera-aligned quads + rival afterburners):')
{
    const SR = await import('file://' + SCENE + '?t=' + (Date.now() + 1))
    const { makeStreakPool, streakLen } = SR
    ok(streakLen(1, 0) === 0.3 && streakLen(1, 0.05) === 1, `streak law: stub at rest, full at dash speed (${streakLen(1, 0)} → ${streakLen(1, 0.05)})`)
    ok(streakLen(1, 5) === 1, 'streak length clamps (a warp drive never draws a 100 m line)')
    let monoS = true; let prevS = -1
    for (let s = 0; s <= 0.08; s += 0.005) { const L = streakLen(1, s); if (L < prevS - 1e-12) monoS = false; prevS = L }
    ok(monoS, 'streak length grows monotonically with speed (no popping)')

    const sp = makeStreakPool(8, { width: 0.08 })
    ok(sp.mesh.material.blending === THREE.AdditiveBlending && sp.mesh.material.depthWrite === false && sp.mesh.material.vertexColors, 'streak quads are additive, depth-write-free, vertex-coloured (glow, not paint)')
    ok(sp.mesh.geometry.index.count === 8 * 6, 'index buffer covers every quad with two triangles')
    sp.spawn(0, 0.2, 0, 0.05, 0, 0, 4, 0xffd23c, 0.3)
    sp.step(-0.001, -1)
    ok(sp.aliveCount === 1, 'a streak spawns alive')
    const Q = sp.mesh.geometry.getAttribute('position')
    const span = (ax) => { let lo = 1e9; let hi = -1e9; for (let i = 0; i < 4; i++) { lo = Math.min(lo, Q['get' + ax](i)); hi = Math.max(hi, Q['get' + ax](i)) } return hi - lo }
    ok(span('X') > span('Y') * 3, `a side-running streak lies along SCREEN X for a default camera (${span('X').toFixed(3)} long vs ${span('Y').toFixed(3)} wide — a dash, not a square)`)
    ok(span('Z') < 1e-6, `all four corners share one depth plane (${span('Z').toExponential(1)}) — a true billboard`)
    const CQ = sp.mesh.geometry.getAttribute('color')
    const luma = (i) => CQ.getX(i) * 0.299 + CQ.getY(i) * 0.587 + CQ.getZ(i) * 0.114
    ok(luma(1) > luma(0) * 1.5 && luma(2) > luma(3) * 1.5, 'streaks taper — the head burns, the tail dims')
    sp.step(-0.001, -1); sp.step(-0.001, -1); sp.step(-0.001, -1); sp.step(-0.001, -1)
    ok(sp.aliveCount === 0, 'streaks retire with their life (no orphaned quads)')
    sp.spawn(0, 0.2, 0, 0.05, 0, 0, 9, 0xffffff, 0.3)
    sp.step(-0.001, -1)
    sp.clear()
    ok(sp.aliveCount === 0 && CQ.getX(0) === 0, 'clear() sweeps live streaks (restart leaves no smear)')

    // velocity INTO the camera must not collapse the quad or smear it in depth
    const sp2 = makeStreakPool(4)
    sp2.spawn(0, 0.2, 0, 0, 0, -0.05, 4, 0xffffff, 0.3)
    sp2.step(-0.001, -1)
    const Q2 = sp2.mesh.geometry.getAttribute('position')
    let finite = true; let sx = 0; let sz2 = 0
    for (let i = 0; i < 4; i++) { finite = finite && Number.isFinite(Q2.getX(i)) && Number.isFinite(Q2.getY(i)) && Number.isFinite(Q2.getZ(i)) }
    let loX = 1e9; let hiX = -1e9; let loZ = 1e9; let hiZ = -1e9
    for (let i = 0; i < 4; i++) { loX = Math.min(loX, Q2.getX(i)); hiX = Math.max(hiX, Q2.getX(i)); loZ = Math.min(loZ, Q2.getZ(i)); hiZ = Math.max(hiZ, Q2.getZ(i)) }
    sx = hiX - loX; sz2 = hiZ - loZ
    ok(finite && sx > 0.1 && sz2 < 1e-6, `velocity straight into the lens falls back to a screen-right dash (span ${sx.toFixed(2)}x, no NaN)`)

    // alignment follows the CAMERA, not the world: yaw the camera 90°, and a
    // world-Z velocity must spread along world Z with zero world-X spread.
    const cam = new THREE.Object3D()
    cam.quaternion.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0, 'YXZ'))
    const sp3 = makeStreakPool(4)
    sp3.spawn(0, 0.2, 0, 0, 0, 0.05, 4, 0xffffff, 0.3)
    sp3.step(-0.001, -1, cam)
    const Q3 = sp3.mesh.geometry.getAttribute('position')
    let lo3x = 1e9; let hi3x = -1e9; let lo3z = 1e9; let hi3z = -1e9
    for (let i = 0; i < 4; i++) { lo3x = Math.min(lo3x, Q3.getX(i)); hi3x = Math.max(hi3x, Q3.getX(i)); lo3z = Math.min(lo3z, Q3.getZ(i)); hi3z = Math.max(hi3z, Q3.getZ(i)) }
    ok(hi3x - lo3x < 1e-6 && hi3z - lo3z > 0.2, `the dash yaws WITH the camera (90° yaw: world-Z spread ${(hi3z - lo3z).toFixed(2)}, world-X ${(hi3x - lo3x).toExponential(1)})`)

    // the shell drives it: player gold + rival exhausts + harness visibility
    const SRC = readFileSync(SHARD, 'utf8')
    ok(SRC.includes('makeStreakPool(') && SRC.includes('streaks.step('), 'index.jsx builds the streak pool and billboards it every tick')
    ok((SRC.match(/streaks\.spawn\(/g) || []).length >= 3, 'gold wheels AND rival exhausts spawn streaks (player + pack covered)')
    ok(SRC.includes('0xff8a30'), 'rival afterburners carry a hot-exhaust colour of their own')
    ok(SRC.includes('streaks: streaks.aliveCount'), 'fx() reports the streak pool to the harness')
    ok((SRC.match(/streaks\.clear\(\)/g) || []).length >= 4, 'every restart path sweeps the streak pool')
}

// ------------------------------------------------------- dusk sky (#478 item 6)
console.log('dusk sky (#478 item 6 — dither + twinkling stars):')
{
    const SK = await import('file://' + SCENE + '?t=' + (Date.now() + 2))
    const { applySkyDither, makeStarDefs, twinkle, STAR_Y_MIN, DITHER_AMP } = SK
    const flatSky = () => {
        const d = new Uint8ClampedArray(64 * 256 * 4)
        for (let i = 0; i < 64 * 256; i++) { d[i * 4] = 60; d[i * 4 + 1] = 30; d[i * 4 + 2] = 40; d[i * 4 + 3] = 255 }
        return d
    }
    const a1 = applySkyDither(flatSky(), 64, 256)
    const a2 = applySkyDither(flatSky(), 64, 256)
    ok(a1.every((v, i) => v === a2[i]), 'the dither is deterministic (identical noise every boot)')
    const levels = new Set()
    for (let y = 0; y < 256; y++) levels.add(a1[(y * 64 + 32) * 4])
    ok(levels.size >= 2, `the dither breaks a flat 60-level band into ${levels.size} dithered levels`)
    let dev = 0
    let alphaKept = true
    for (let i = 0; i < 64 * 256; i++) {
        dev = Math.max(dev, Math.abs(a1[i * 4] - 60), Math.abs(a1[i * 4 + 1] - 30), Math.abs(a1[i * 4 + 2] - 40))
        if (a1[i * 4 + 3] !== 255) alphaKept = false
    }
    ok(dev > 0 && dev <= Math.ceil(DITHER_AMP), `the noise stays subtle (${dev} / ${DITHER_AMP} levels max deviation)`)
    ok(alphaKept, 'the dither touches colour only — alpha survives')
    const vals = new Set()
    for (let t = 0; t < 240; t++) vals.add(Math.round(twinkle(0.3, t) * 1000) / 1000)
    ok(vals.size >= 40, `twinkle varies smoothly over 4s (${vals.size} distinct levels)`)
    let lo = 1
    let hi = 0
    for (let t = 0; t < 600; t++) { const v = twinkle(0.77, t); lo = Math.min(lo, v); hi = Math.max(hi, v) }
    ok(lo >= 0.4 - 1e-9 && hi <= 1 + 1e-9 && hi - lo > 0.5, `twinkle stays in [0.4,1] and runs the full range (${lo.toFixed(2)}..${hi.toFixed(2)})`)
    const defs = makeStarDefs()
    ok(defs.length >= 48, `the star field has ${defs.length} stars`)
    ok(defs.every((d) => d.dir[1] >= STAR_Y_MIN), `every star sits in the UPPER band (y >= ${STAR_Y_MIN}) — the dusk rim stays clean`)
    ok(defs.every((d) => Math.abs(Math.hypot(d.dir[0], d.dir[1], d.dir[2]) - 1) < 1e-9), 'star directions are unit vectors (the field rides the dome radius)')
    ok(JSON.stringify(defs) === JSON.stringify(makeStarDefs()), 'the star field is deterministic (same sky every boot)')
    ok(new Set(defs.map((d) => Math.round(d.phase * 1000))).size >= defs.length * 0.8, 'stars twinkle OUT of step (spread phases)')
    const SRC6 = readFileSync(SHARD, 'utf8')
    ok(SRC6.includes('applySkyDither(id.data'), 'skyTex dithers the dusk gradient before upload')
    ok(SRC6.includes('new THREE.Points(') && /twinkleStars\(g\.tick/.test(SRC6), 'index.jsx builds the star points and twinkles them every tick')
    ok(SRC6.includes('stars: () =>'), 'the harness reads the star field via __cometHDTest.stars()')
}

// ------------------------------------------------------ wall variety (#478 item 7)
// The Gulch's two cliff walls wore ONE strata texture end to end, so the same
// band pattern tiled past at speed. Each wall now carries a per-section rock
// tint (vertex colours × shared map) cycling four stone families per lap, the
// two sides out of phase, blended so the lap seam stays continuous.
console.log('wall variety (#478 item 7 — per-section rock tint, sides out of phase):')
{
    const WV = await import('file://' + SCENE + '?t=' + (Date.now() + 3))
    const { wallTint, WALL_TINT_PALETTE, WALL_TINT_STEPS, trackGeometryStats: freshStats } = WV
    ok(WALL_TINT_STEPS % WALL_TINT_PALETTE.length === 0, `the tint cycle closes on itself (${WALL_TINT_STEPS} steps / ${WALL_TINT_PALETTE.length} stone families) — every lap repeats the SAME stone story`)
    ok(WALL_TINT_PALETTE.every((c) => c.every((v) => v > 0.4 && v <= 1)), 'tints stay bright (0.4..1 multipliers) — they vary the stone, they never paint it night')
    const lum = (c) => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114
    const maxDelta = Math.max(...WALL_TINT_PALETTE.map((c, k) => {
        const b = WALL_TINT_PALETTE[(k + 1) % WALL_TINT_PALETTE.length]
        return Math.max(...c.map((v, j) => Math.abs(b[j] - v)))
    }))
    const SAMPLE_BOUND = maxDelta * 1.5 * (WALL_TINT_STEPS / TRACK.N) * 1.5
    let lawMono = true; let prevT = null; let worstJump = 0
    for (let i = 0; i <= TRACK.N; i++) {
        const t = wallTint(i % TRACK.N, 1)
        if (!t.every(Number.isFinite)) lawMono = false
        if (prevT) { const d = Math.abs(lum(t) - lum(prevT)); worstJump = Math.max(worstJump, d); if (d > SAMPLE_BOUND) lawMono = false }
        prevT = t
    }
    ok(lawMono, `the tint law is finite and smooth ring by ring (worst ring-to-ring swing ${worstJump.toExponential(1)}u — a hard band step would be ~${maxDelta.toFixed(2)})`)
    for (const c of COURSES) {
        selectCourse(c.id)
        const G = freshStats().geos
        const tints = (geo) => {
            const CQ = geo.getAttribute('color')
            const set = new Set(); let lo = 1; let hi = 0
            for (let v = 0; v < CQ.count; v += 2) {
                set.add(`${CQ.getX(v).toFixed(2)},${CQ.getY(v).toFixed(2)},${CQ.getZ(v).toFixed(2)}`)
                const l = lum([CQ.getX(v), CQ.getY(v), CQ.getZ(v)])
                lo = Math.min(lo, l); hi = Math.max(hi, l)
            }
            return { set: set.size, spread: hi - lo }
        }
        const wl = tints(G.wallL); const wr = tints(G.wallR)
        ok(wl.set >= 4 && wr.set >= 4, `${c.id}: both walls read varied stone along the lap (${wl.set} distinct tints left, ${wr.set} right — one texture tiled alone gave 1)`)
        ok(wl.spread >= 0.1 && wr.spread >= 0.1, `${c.id}: stone brightness swings ${wl.spread.toFixed(2)}u left / ${wr.spread.toFixed(2)}u right (bleached sand to umber, not a wash)`)
        const R = freshStats().geos
        const aL = R.wallL.getAttribute('color'); const aR = R.wallR.getAttribute('color')
        let phaseDiffers = false
        for (let i = 0; i < 200; i++) {
            if (Math.abs(aL.getX(i * 2) - aR.getX(i * 2)) > 1e-3) { phaseDiffers = true; break }
        }
        ok(phaseDiffers, `${c.id}: the two walls run out of phase (a straight shows different rock left AND right)`)
        const N = freshStats().geos.wallL.getAttribute('position').count / 2 - 1
        const seamA = wallTint(0, 1); const seamB = wallTint(N - 1, 1)
        const seamGap = Math.max(...seamA.map((v, k) => Math.abs(v - seamB[k])))
        ok(seamGap < 0.06, `${c.id}: the tint cycle closes across the start/finish seam (worst channel step ${seamGap.toFixed(3)})`)
    }
    selectCourse('gulch')
    const SRC7 = readFileSync(SHARD, 'utf8')
    ok(/const strataMat = mat\(tex\(strataTex\(\)\), \{ vertexColors: true \}\)/.test(SRC7), 'index.jsx lets the wall material read the per-section tints (vertexColors)')
    ok(SRC7.includes('M.wallL, strataMat') && SRC7.includes('M.wallR, strataMat'), 'both cliff walls share the tinted strata material (retextured, not rebuilt)')
}

// #530 residual (Jon's post-#518 item 3): dips darken slightly — a cheap AO feel
// via vertex colours. aoShade sinks with elevation (and the #530 dip law) inside
// [1-AO_MAX, 1]; road + run-off + walls all consume it. Pinned four ways:
// (a) the exported law bounds and equals the geometry ring by ring, (b) elevated
// courses actually reach shade (mutate aoShade -> 1 and these go red),
// (c) the lowest asphalt sits darker than the highest (elevation drives it),
// (d) the flat Gulch keeps its shipped look EXACTLY (shade 1, walls = wallTint).
console.log('dip AO shade (#530 residual — dips darken by vertex tint):')
{
    const AO = await import('file://' + SCENE + '?t=' + (Date.now() + 4))
    const { aoShade, AO_MAX, wallTint, trackGeometryStats: AOStats } = AO
    ok(AO_MAX > 0.05 && AO_MAX <= 0.5, `AO darkening is a shade, not a repaint (${AO_MAX})`)
    for (const id of ['gulch', 'sandbank', 'corkscomb']) {
        selectCourse(id)
        const G = AOStats().geos
        const RC = G.road.getAttribute('color')
        ok(!!RC && RC.count === (TRACK.N + 1) * 2, `${id}: asphalt carries a per-ring colour attribute (${RC ? RC.count : 0} verts)`)
        let bad = 0; let lo = 1; let hi = 0
        for (let i = 0; i <= TRACK.N; i++) {
            const s = aoShade(i % TRACK.N)
            if (Math.abs(RC.getX(i * 2) - s) > 1e-6 || Math.abs(RC.getX(i * 2 + 1) - s) > 1e-6) bad++
            lo = Math.min(lo, RC.getX(i * 2)); hi = Math.max(hi, RC.getX(i * 2))
        }
        ok(bad === 0, `${id}: asphalt shade equals aoShade ring by ring (${bad} mismatches; dropping the colourAt wiring reads 1)`)
        ok(hi > 0.999 && lo < 1 - 0.08, `${id}: asphalt spans sunlit crests to shaded dips (${lo.toFixed(3)}..${hi.toFixed(3)}; a constant law goes red)`)
        let wbad = 0
        const WC = G.wallL.getAttribute('color')
        for (let i = 0; i < TRACK.N; i++) {
            const s = aoShade(i); const t = wallTint(i, -1)
            if (Math.abs(WC.getX(i * 2) - t[0] * s) > 1e-6 || Math.abs(WC.getX(i * 2 + 1) - t[0] * s) > 1e-6) wbad++
        }
        ok(wbad === 0, `${id}: wall stone shade equals wallTint × aoShade (${wbad} mismatches; forgetting the AO multiply on walls reads red)`)
        let iLo = 0; let iHi = 0
        for (let i = 1; i < TRACK.N; i++) {
            if (TRACK.pts[i].h < TRACK.pts[iLo].h) iLo = i
            if (TRACK.pts[i].h > TRACK.pts[iHi].h) iHi = i
        }
        ok(aoShade(iLo) < aoShade(iHi) - 0.1, `${id}: the lowest asphalt sits in real shade vs the highest (${aoShade(iLo).toFixed(3)} vs ${aoShade(iHi).toFixed(3)}) — elevation drives the darkening`)
        const GC = G.gutterR.getAttribute('color')
        let gLo = 1
        for (let v = 0; v < GC.count; v++) gLo = Math.min(gLo, GC.getX(v))
        ok(gLo < 1 - 0.08, `${id}: the run-off sinks with the asphalt too (min ${gLo.toFixed(3)})`)
    }
    selectCourse('gulch')
    let parked = 0
    let iHi0 = 0
    for (let i = 1; i < TRACK.N; i++) if (TRACK.pts[i].h > TRACK.pts[iHi0].h) iHi0 = i
    for (let i = 0; i < TRACK.N; i++) if (aoShade(i) > 0.999) parked++
    ok(parked > 0, `the AO law parks at full brightness on the crests/straights (${parked} rings ride the sun; the summit at idx ${iHi0} reads ${aoShade(iHi0).toFixed(3)})`)
    ok(aoShade(iHi0) > 0.999, `the course summit keeps raw shipped brightness (${aoShade(iHi0).toFixed(3)}) — AO only ADDS shade, it never repaints the top of the world`)
}

// #478 item 8 HUD mutant: fold the portrait lift back to 1 — the phone-readability
// gates MUST go red under this run.
const HLAW = 'export const HUD_PORTRAIT_MAX = 1.3'
const HUTIL = 'export const HUD_PORTRAIT_MAX = 1 /* hudmut */'
let hudmutat = false
if (args.includes('--mutate-hud')) {
    const hsrc = readFileSync(SCENE, 'utf8')
    if (!hsrc.includes(HLAW)) { console.error('MUTATE_HUD: portrait lift not found — probing stale code.'); process.exit(2) }
    plant(SCENE, hsrc.replace(HLAW, HUTIL))
    hudmutat = true
    console.log('  ..    mutated: portrait phones stop scaling the HUD up — the readability gates MUST report a FAIL')
    process.on('exit', () => {
        if (hudmutat) {
            pull(SCENE)
            console.log('  ..    hud mutation restored')
        }
    })
}

// #7910 mapdock mutant: fold the minimap dock back to the row top — the WATCH
// pill sits on the map's top arc again, exactly the pre-#7910 hole. The law
// pin AND both browser clearance gates MUST report a FAIL under this run.
const MDLAW = 'export const PILL_DOCK = 50'
const MDUTIL = 'export const PILL_DOCK = 2 /* mapdockmut */'
let mapdockmutat = false
let mapdockPrev = null // #8051: served-module hash BEFORE the plant (delivery baseline)
if (args.includes('--mutate-mapdock')) {
    const msrc = readFileSync(SCENE, 'utf8')
    if (!msrc.includes(MDLAW)) { console.error('MUTATE_MAPDOCK: dock law not found — probing stale code.'); process.exit(2) }
    if (!SKIP_BROWSER) mapdockPrev = await snapshotServed(modUrlFor(SCENE))
    plant(SCENE, msrc.replace(MDLAW, MDUTIL))
    mapdockmutat = true
    console.log('  ..    mutated: the minimap dock folds back to the row top — the pill covers the map; law pin + browser gates MUST report a FAIL')
    process.on('exit', () => {
        if (mapdockmutat) {
            pull(SCENE)
            console.log('  ..    mapdock mutation restored')
        }
    })
}

// #8051 delivery proof (see the WHO block): served bytes must change. The
// old numeric marker (/PILL_DOCK\s*=\s*2\b/) was folding-safe but still only
// proved ONE shape of plant; the byte-change witness covers every form and
// keeps all three proofs on one mechanism.
if (args.includes('--mutate-mapdock') && !SKIP_BROWSER) {
    const modUrl = modUrlFor(SCENE)
    if (mapdockPrev == null) {
        console.error(`MUTATE_MAPDOCK: could not snapshot ${modUrl} before the plant (dev server down?) — delivery unprovable. Start the dev server and rerun.`)
        process.exit(2)
    }
    if (!(await awaitServedChange(mapdockPrev, modUrl))) {
        console.error(`MUTATE_MAPDOCK: ${modUrl} served bytes never changed after the plant in 60s — the browser gates would measure clean code. Restart the dev server and rerun.`)
        process.exit(2)
    }
    console.log('  ..    dev server confirmed: the browser will be handed the mutated dock law')
}

// ---------------------------------------------------- phone HUD (#478 item 8)
// A 390x844 portrait phone is width-bound under the old fit ratio (0.93) and
// drew 7px digits. Portrait viewports now take a height-driven lift, the floor
// sits at 0.85, and the HUD row rides the safe-area inset so the #437 corner
// chrome never writes over the POS stack on notched devices.
console.log('phone HUD (#478 item 8 — portrait scale, readable floor, safe-area top):')
{
    const HS = await import('file://' + SCENE + '?t=' + (Date.now() + 4))
    const { hudScale, hudTop, HUD_MIN, HUD_PORTRAIT_MAX, CHROME_BAND, PILL_DOCK } = HS
    const OLD = (w, h) => Math.max(0.72, Math.min(2, Math.min(h / 240, w / 420)))
    ok(HUD_MIN > 0.72, `floor lifted 0.72 → ${HUD_MIN} (no more 7px digits on a small screen)`)
    const phone = hudScale(390, 844)
    ok(phone >= 1.1 && phone <= 2, `390x844 portrait draws a thumb-readable cluster (u=${phone.toFixed(2)}, old law gave ${OLD(390, 844).toFixed(2)})`)
    ok(hudScale(320, 568) >= HUD_MIN, `even a 320x568 phone holds the floor (u=${hudScale(320, 568).toFixed(2)})`)
    ok(hudScale(844, 390) === OLD(844, 390), `landscape keeps the old fit (${hudScale(844, 390).toFixed(2)} — the portrait lift never fires sideways)`)
    ok(hudScale(1280, 800) === OLD(1280, 800), `desktop is untouched (u=${hudScale(1280, 800)})`)
    ok(hudScale(640, 426) === OLD(640, 426), `the lite CI box is untouched (u=${hudScale(640, 426).toFixed(2)})`)
    let monoH = true; let prevH = -1
    for (let h = 540; h <= 1400; h += 20) { const s = hudScale(390, h); if (s < prevH - 1e-12) monoH = false; prevH = s }
    ok(monoH, 'portrait scale grows monotonically with height (no popping between phone sizes)')
    ok(hudScale(390, 2400) <= 2, `a portrait tablet still clamps (u=${hudScale(390, 2400)})`)
    ok(HUD_PORTRAIT_MAX <= 1.35 && CHROME_BAND >= 78, `the lift stays sane (${HUD_PORTRAIT_MAX}x cap) and the chrome band outstands the left stack (${CHROME_BAND} >= 78 — ARCADE y12-38, FEEDBACK y44-70)`)
    ok(hudTop(0) >= 78, `desktop row docks below the whole chrome stack (top ${hudTop(0)} over the left stack's ~70px bottom)`)
    ok(hudTop(47) === CHROME_BAND + 47, `a notched phone pushes the row by the same inset the chrome rides (${hudTop(47)} for a 47px notch)`)
    let collides = false
    for (const sat of [0, 20, 47, 59]) if (hudTop(sat) - sat < 78) collides = true
    ok(!collides, 'ARCADE/PAUSE never overlap the instrument row at any safe-area inset (>=1px gap on every notch)')
    const SRC8 = readFileSync(SHARD, 'utf8')
    ok(SRC8.includes('hudScale(cssW, cssH)') && SRC8.includes('hudTop(safeTop)'), 'index.jsx drives scale + top from the shared laws')
    ok(SRC8.includes("'--sat'"), 'the shell reads the same safe-area inset the chrome uses')
    ok(SRC8.includes('hud: () =>'), 'the harness measures the live HUD layout via __cometHDTest.hud()')
    // #7910: the WATCH pill is docked chrome — 4.75rem (76px) top + the 44px
    // pill (#1656) + the 8px gap the toast keeps over it (#1653) = a clear
    // dock at 128px from the safe-area top. The row starts at CHROME_BAND
    // (78), so the top-right panel docks at hudTop + PILL_DOCK. Pre-#7910 the
    // minimap drew at the row top and the pill covered its top arc — and the
    // rival dots near it — on every race frame, desktop and phone alike.
    ok(CHROME_BAND + PILL_DOCK >= 76 + 44 + 8, `the minimap dock clears the WATCH pill's band (row ${CHROME_BAND} + dock ${PILL_DOCK} = ${CHROME_BAND + PILL_DOCK}px >= 128 — pill y76-120 + 8px gap)`)
    ok(SRC8.includes('y: top + PILL_DOCK'), 'the minimap rect docks below the pill band (one geometry, measured by __cometHDTest.hud())')
    ok(SRC8.includes('const MR = hudRects.mini'), 'the drawn minimap reads the contract rect — no second geometry to drift')
}

// ------------------------------------------------------------------ rules
console.log('reused sim keeps its rules under the new renderer:')
{
    const h1 = []; const h2 = []
    const gA = makeGame(0); const gB = makeGame(0)
    for (let i = 0; i < 900; i++) { step(gA, decide(gA)); h1.push(stateHash(gA)); step(gB, decide(gB)); h2.push(stateHash(gB)) }
    ok(h1.join() === h2.join(), 'same seed replays identically, tick for tick (900 ticks)')
}
{
    // #8087: the POS plate must not crown an idle player. The grid sits just
    // BEHIND the start/finish seam, so rivals crossed the line seconds in with
    // no lap banked (gates empty) — the old rank metric read the WRAPPED
    // nearest-point s (lap*len + s), which snapped to ~0 on that crossing and
    // dropped the field below the stationary grid kart: the plate said 1st
    // while the race ran away. Rank reads the monotonic odometer (k.odo) now —
    // it only ever grows, so it is honest from tick one, lap after lap.
    const g = makeGame(7)
    g.phase = 'race'; g.count = 0
    const gridOdo = g.karts[0].odo   // the idle player's grid-slot odometer
    for (let i = 0; i < 60 * 6; i++) step(g, null)   // 6 s: field crosses the seam, player never moves
    const P = g.karts[0]
    ok(P.place === g.karts.length, `#8087: idle grid player ranks LAST, not 1st (POS ${P.place}/${g.karts.length})`)
    const byOdo = [...g.karts].sort((a, b) => b.odo - a.odo)
    ok(byOdo.every((k, i) => k.place === i + 1), '#8087: place order == odometer order (no seam inversion)')
    // the idle kart's odometer never moved (ds = 0 every tick), and every
    // rival really covered ground ahead of the grid slot
    ok(P.odo === gridOdo, '#8087: idle odometer static at its grid slot')
    ok(g.karts.slice(1).every((k) => k.odo > P.odo), '#8087: every rival odometer past the idle player')
}
{
    // the ladder pays (reference implementation: cometcheck's treadmill — pin
    // the kart to one road point so a long drift accrues without it wandering
    // into a wall). In a real race the autopilot's line precision rarely holds
    // a drift long enough; that gap rides the shared sim and is filed to QA.
    const p = TRACK.pts[40]
    const run = (ticks) => {
        const g = makeGame(5)
        g.phase = 'race'; g.count = 0
        const P = g.karts[0]
        P.v = 6; P.lapStart = -999
        const pin = () => { P.x = p.x; P.y = p.y; P.a = p.a; P.idx = 40; P.hint = 40 }
        for (let i = 0; i < ticks; i++) { pin(); step(g, { u: true, r: true, drift: true }) }
        step(g, { u: true })
        return P
    }
    const short = run(70)
    ok(short.boostT > 0 && short.boostTier === 0, `held drift pays tier 0 on release (boostT ${short.boostT})`)
    const gold = run(170)
    ok(gold.boostT > 0 && gold.boostTier === 2, `165-tick hold pays the GOLD turbo (boostT ${gold.boostT})`)
    ok(gold.boostT > short.boostT, 'higher tiers pay longer boosts')
}
{
    const g = makeGame(0)
    const P = g.karts[0]
    let t = 0
    const banked = [0, 0, 0]
    while (!g.end && t < 60000) {
        step(g, decide(g))
        for (const ev of g.events.splice(0)) if (ev.e === 'boost' && ev.who === 'COMET') banked[ev.tier]++
        t++
    }
    ok(g.end === 'win', `autopilot drives the field from P7 and WINS (${(t / 60).toFixed(1)}s world time, ${P.lap} laps)`)
    // #11002: on a REAL race the displayed total sums to its own splits —
    // raceStart anchors at GO and the crossing law re-arms lapStart every
    // pass, so finishT − raceStart is exactly the sum of the lapTimes.
    const sumSplits = P.lapTimes.reduce((a, b) => a + b, 0)
    ok(g.raceStart > 0 && P.finishT - g.raceStart === sumSplits,
        `the end total sums to its own splits (#11002: raceStart ${g.raceStart}, finishT ${P.finishT}, splits ${sumSplits})`)
    ok(banked[0] + banked[1] + banked[2] >= 3, `the ladder pays in a REAL race, not just the treadmill: ${banked[0]} blue + ${banked[1]} violet + ${banked[2]} gold banked (#471 item 8)`)
    ok(banked[2] >= 1, 'the autopilot banks the GOLD tier in-race')
}

// ---------------------------------------------------------------- #7927 zig lesson
// #517 law: the player's first sub-tier off-road dump fires zigHint once per
// race and starts the 240-tick lesson clock. HD consumed no event and drew
// nothing — the twin taught the recovery, HD shipped the crash alone (#7927).
console.log('the off-road drift lesson (#7927 — #517 law, Node half):')
{
    const g = makeGame(5)
    g.phase = 'race'; g.count = 0
    const P = g.karts[0]
    const p = TRACK.pts[40]
    const lat = TRACK.ROAD_R + (wallLatAt(40, 1) - TRACK.ROAD_R) * 0.6 // inside the sand band
    const evs = []
    const pin = () => { P.x = p.x + Math.cos(p.a + Math.PI / 2) * lat; P.y = p.y + Math.sin(p.a + Math.PI / 2) * lat; P.a = p.a; P.idx = 40; P.hint = 40; P.v = 5.2 }
    const dump = (hold) => {
        for (let i = 0; i < hold; i++) { pin(); step(g, { u: true, r: true, drift: true }); evs.push(...g.events.splice(0)) }
        pin(); step(g, { u: true }); evs.push(...g.events.splice(0))
    }
    dump(20)
    ok(P.offroad && P.surf !== 'road', `the seat is off-road (surf ${P.surf}) — the law's own condition`)
    ok(g.zigHint === 1 && g.zigHintT === 240, `the first sub-tier dump fires the lesson (zigHintT ${g.zigHintT}, law 240)`)
    ok(evs.filter((e) => e.e === 'zigHint' && e.who === 'COMET').length === 1, 'the sim names the lesson COMET (#7894 law) — exactly one event')
    const tAfter = g.zigHintT
    dump(20)
    ok(g.zigHintT === tAfter - 21 && evs.filter((e) => e.e === 'zigHint').length === 1, `once per race: the second dump never re-fires (clock ${tAfter} -> ${g.zigHintT} — counts down only)`)
}

// ---------------------------------------------------------------- #8751 stall lesson
// The zigHint law teaches the off-road drift dump; a kart pinned off-road at
// walking speed with the throttle held — the dead end a first-timer actually
// reaches — got silence. Once per race, CFG.stuckTicks of that state fires
// stuckHint + the 240-tick band clock; the certified line fires zero.
// #11164 (scout round 19): the sand's crawl oscillates v around the old
// walking-speed line, so the hard reset made the lesson — and the touch door
// behind it — unreachable in the state a missed corner actually leaves; the
// counter now hystereses (stuckVIn/stuckVOut) and rescueTicks of the held
// stall re-seats the kart on the road.
let stallhardmut = false, rescuemut = false
if (MUTATE_STALLHARD) {
    let vsrc = readFileSync(SIM, 'utf8')
    const L = 'const stallOut = !k.offroad || thr <= 0 || k.spinT > 0 || k.v > CFG.stuckVOut'
    if (!vsrc.includes(L)) { console.error(`MUTATE_STALLHARD: gate not found — probing stale code: ${L}`); process.exit(2) }
    plant(SIM, vsrc.replace(L, 'const stallOut = !k.offroad || thr <= 0 || k.spinT > 0 || k.v > CFG.stuckVIn /* stallhardmut */'))
    stallhardmut = true
    console.log('  ..    mutated: the stall counter resets at the crawl\'s own line — the #11164 crawl gates MUST report FAIL')
    process.on('exit', () => {
        if (stallhardmut) {
            pull(SIM)
            console.log('  ..    stall-hysteresis mutation restored')
        }
    })
}
if (MUTATE_RESCUE) {
    let vsrc = readFileSync(SIM, 'utf8')
    const L = 'if (k.rescueT >= CFG.rescueTicks && g.rescueCd <= 0) {'
    if (!vsrc.includes(L)) { console.error(`MUTATE_RESCUE: gate not found — probing stale code: ${L}`); process.exit(2) }
    plant(SIM, vsrc.replace(L, 'if (false && k.rescueT >= CFG.rescueTicks) { /* rescuemut */'))
    rescuemut = true
    console.log('  ..    mutated: the rescue never re-seats — the #11164 rescue gates MUST report FAIL')
    process.on('exit', () => {
        if (rescuemut) {
            pull(SIM)
            console.log('  ..    rescue mutation restored')
        }
    })
}
console.log('the off-road stall lesson (#8751, Node half):')
{
    const g = makeGame(5)
    g.phase = 'race'; g.count = 0
    const P = g.karts[0]
    const p = TRACK.pts[40]
    const lat = TRACK.ROAD_R + (wallLatAt(40, 1) - TRACK.ROAD_R) * 0.6 // inside the sand band
    const evs = []
    const pin = () => { P.x = p.x + Math.cos(p.a + Math.PI / 2) * lat; P.y = p.y + Math.sin(p.a + Math.PI / 2) * lat; P.a = p.a; P.idx = 40; P.hint = 40; P.v = 0 }
    let fired = -1
    let tAtFire = 0
    for (let i = 0; i < 200; i++) {
        pin(); step(g, { u: true }); evs.push(...g.events.splice(0))
        if (fired < 0 && g.stuckHint === 1) { fired = i; tAtFire = g.stuckHintT }
    }
    ok(fired >= 85 && fired <= 100, `the stall law fires at ~90 ticks of off-road hold (tick ${fired}, law ${90})`)
    ok(tAtFire === 240, `the band clock arms at the fire tick (stuckHintT ${tAtFire}, law 240)`)
    ok(evs.filter((e) => e.e === 'stuckHint' && e.who === 'COMET').length === 1, 'the sim names the lesson COMET (#7894 law) — exactly one event')
    const tAfter = g.stuckHintT
    for (let i = 0; i < 30; i++) { pin(); step(g, { u: true }); evs.push(...g.events.splice(0)) }
    ok(g.stuckHintT === tAfter - 30 && evs.filter((e) => e.e === 'stuckHint').length === 1, `once per race: the held stall never re-fires (clock ${tAfter} -> ${g.stuckHintT} — counts down only)`)
}
{
    // the certified autopilot line never stalls: 30 s on the proven route
    const c = makeGame(3)
    c.phase = 'race'; c.count = 0
    for (let i = 0; i < 60 * 30; i++) step(c, decide(c))
    ok(c.stuckHint === 0, `#8751: the certified line fires zero stalls (stuckHint ${c.stuckHint})`)
    ok(c.rescueCd === 0, `#11164: the certified line never needs the rescue (rescueCd ${c.rescueCd})`)
}
{
    // scout round 21 (#11463): the FINAL LAP trigger law — the callout's clock
    // arms only on the COMET lap event that opens lap LAPS/LAPS. Race the
    // certified line to the flag and read the ledger: the crossings arrive as
    // lap 1, 2, 3, 4 and the trigger predicate (ev.lap === LAPS - 1) is true
    // of exactly one of them — laps 1-2 ring the ordinary chime only.
    const c = makeGame(3)
    c.phase = 'race'; c.count = 0
    const laps = []
    for (let i = 0; i < 60 * 200 && !c.end; i++) {
        step(c, decide(c))
        for (const e of c.events.splice(0)) if (e.e === 'lap' && e.who === 'COMET') laps.push(e.lap)
    }
    ok(laps.join(',') === '1,2,3,4', `the certified line banks four crossings (${laps.join(',')})`)
    ok(laps.filter((l) => l === LAPS - 1).length === 1, `the trigger lap (LAPS - 1 = ${LAPS - 1}) appears exactly once in the ledger`)
    ok(!!c.end, 'the line reaches the flag — the ledger is a whole race, not a fragment')
}
{
    // #11164: the crawl the old law could not see, and the rescue that ends it.
    // The sand's own oscillation (measured 0.7-2.0 over 24 s of held throttle,
    // scout round 19): v crosses the old walking-speed line every few ticks, so
    // a hard reset never reached 90 consecutive — the lesson and the touch
    // door behind it stayed dark while the run died in the sand.
    // The mutants plant on disk; this block must run against the PLANTED sim,
    // so it takes a fresh cache-busted import (the #8572 block's pattern) —
    // the static import at the top of the file predates the plant.
    const S = await import('file://' + SIM + '?t=' + (Date.now() + 11164))
    const wrapA = (x) => { while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return x }
    const g = S.makeGame(7)
    g.phase = 'race'; g.count = 0
    // isolate the law: rivals finished, parked on the grid — a passing rival
    // would kartBump the re-seated kart off the centerline and muddy the proof
    for (let i = 1; i < g.karts.length; i++) g.karts[i].finished = true
    const P = g.karts[0]
    const p = TRACK.pts[40]
    const lat = TRACK.ROAD_R + (wallLatAt(40, 1) - TRACK.ROAD_R) * 0.6 // inside the sand band
    const evs = []
    const pinV = (v) => { P.x = p.x + Math.cos(p.a + Math.PI / 2) * lat; P.y = p.y + Math.sin(p.a + Math.PI / 2) * lat; P.a = p.a; P.idx = 40; P.hint = 40; P.v = v }
    let fired = -1, rescued = -1
    for (let i = 0; i < 400 && rescued < 0; i++) {
        // 1.2..2.8: crosses the OLD walking-speed line (1.5) every few ticks —
        // the hard reset never reached 90 consecutive — and crosses stuckVIn
        // (2.5) but never stuckVOut (3.5): only the hysteresis band holds.
        // Accumulation runs on 7 of 9 ticks (v < 2.5), so the 90th accumulating
        // tick is i=113 and the 240th is i=307 — exact, or the proof is loose.
        pinV(1.2 + (i % 9) * 0.2)
        S.step(g, { u: true }); evs.push(...g.events.splice(0))
        if (fired < 0 && g.stuckHint === 1) fired = i
        if (evs.some((e) => e.e === 'sandRescue')) rescued = i
    }
    ok(fired === 113, `#11164: the crawl now reaches the lesson (tick ${fired} — the old hard reset never did)`)
    ok(rescued === 307, `#11164: the held crawl re-seats at the rescue law's tick (tick ${rescued}, law 240 accumulating)`)
    const d = Math.hypot(P.x - TRACK.pts[P.idx].x, P.y - TRACK.pts[P.idx].y)
    ok(d < 1, `#11164: the kart is back on the centerline (dist ${d.toFixed(2)})`)
    ok(Math.abs(wrapA(P.a - TRACK.pts[P.idx].a)) < 0.01, '#11164: facing the course tangent')
    ok(P.v === 0, '#11164: stopped under the rescue — the player re-accelerates')
    ok(P.stuckT === 0 && P.rescueT === 0, '#11164: both counters clear with the re-seat')
    ok(evs.filter((e) => e.e === 'sandRescue' && e.who === 'COMET').length === 1, '#11164: exactly one rescue event, named COMET (#7894 law)')
    ok(g.stuckHintT === 0, '#11164: the lesson band clears with the rescue (its job is done)')
    ok(g.rescueCd > 0, `#11164: the cooldown arms (${g.rescueCd} > 0) — a second stall cannot chain-rescue`)
}
{
    // scout round 29 (#12337, slot a): the band leaves when the kart leaves
    // the stall state. A player leg caught the "BACKS OFF" lesson blinking at
    // 164 km/h ON the road — the 240-tick window ignored the sim's own exit
    // condition (#11164 hysteresis). The rescue law already clears the clock
    // ("its job is done"); the escape clears it the same way. A throttle lift
    // or a spin off-road keeps the band: still stuck, still the right advice.
    const g = makeGame(7)
    g.phase = 'race'; g.count = 0
    for (let i = 1; i < g.karts.length; i++) g.karts[i].finished = true
    const P = g.karts[0]
    const p = TRACK.pts[40]
    const lat = TRACK.ROAD_R + (wallLatAt(40, 1) - TRACK.ROAD_R) * 0.6 // inside the sand band
    const pinAt = (v, onRoad) => {
        const l = onRoad ? 0 : lat
        P.x = p.x + Math.cos(p.a + Math.PI / 2) * l
        P.y = p.y + Math.sin(p.a + Math.PI / 2) * l
        P.a = p.a; P.idx = 40; P.hint = 40; P.v = v
    }
    let fired = -1
    for (let i = 0; i < 200 && fired < 0; i++) {
        pinAt(0, false); step(g, { u: true }); g.events.splice(0)
        if (g.stuckHint === 1) fired = i
    }
    ok(fired >= 85 && fired <= 100, `the lesson still fires at ~90 ticks of off-road hold (tick ${fired})`)
    for (let i = 0; i < 10; i++) { pinAt(0, false); step(g, { u: false }); g.events.splice(0) }
    ok(g.stuckHintT > 0, `a throttle lift off-road keeps the band (clock ${g.stuckHintT}) — still stuck, still the right advice`)
    for (let i = 0; i < 5; i++) { pinAt(6, true); step(g, { u: true }); g.events.splice(0) }
    ok(g.stuckHintT === 0, `the escape clears the band like the rescue does (clock ${g.stuckHintT}) — no "BACKS OFF" at speed`)
}
{
    // source pins: the law, the countdown, and HD's band draw + blip + probe
    const vsrc = readFileSync(SIM, 'utf8')
    ok(vsrc.includes('const stallIn = k.isPlayer && k.offroad && thr > 0 && k.spinT === 0 && k.v < CFG.stuckVIn'), '#8751/#11164: the stall law reads the sim state (offroad, speed, throttle) with the crawl hysteresis')
    ok(vsrc.includes('const stallOut = !k.offroad || thr <= 0 || k.spinT > 0 || k.v > CFG.stuckVOut'), '#11164: the hysteresis clears above the crawl band, not inside it')
    ok(vsrc.includes("g.events.push({ e: 'sandRescue', who: k.name })"), '#11164: the rescue names the kart it hands back (#7894 law)')
    ok(vsrc.includes('if (g.rescueCd > 0) g.rescueCd--'), '#11164: the rescue cooldown decays on the same beat as the band clock')
    ok(vsrc.includes('if (g.stuckHintT > 0) g.stuckHintT--'), '#8751: the band clock decays on the same beat as the zig clock')
    const jsx2 = readFileSync(SHARD, 'utf8')
    ok(jsx2.includes("const STUCK_TEXT = 'STALLED — S / STICK-DOWN BACKS OFF'"), '#8751: HD draws the stall lesson (band text)')
    ok(jsx2.includes('stuckLesson: () => ({ t: g.stuckHintT, drawn: stuckDrawn, rect: hudRects.stuck })'), '#8751: HD publishes the stall contract (probe)')
    ok(jsx2.includes("if (ev.e === 'stuckHint' && ev.who === 'COMET')"), '#8751: HD voices the stall blip player-only (#7894 law)')
    ok(jsx2.includes("ev.e === 'sandRescue' && ev.who === 'COMET'"), '#11164: HD voices the rescue player-only (#7894 law)')
    ok(jsx2.includes('P0.offroad && P0.v < CFG.stuckVIn && P0.spinT === 0'), '#11164: the touch stall door reads the crawl band, not the dead walking-speed line')
    ok(jsx2.includes('hctx.fillText(TOUCH ? STUCK_TAP_TEXT : STUCK_TEXT,'), '#10747: the stall band names a door the device has — touch reads TAP FOR MENU for the whole hint window, desktop keeps the S lesson (#10560 law conformed)')
}
{
    const jsx = readFileSync(SHARD, 'utf8')
    ok(jsx.includes("ev.e === 'zigHint' && ev.who === 'COMET'"), 'HD consumes the zigHint event under the COMET name law (#7894)')
    ok(jsx.includes("st.screen !== 'attract' && g.zigHintT > 0"), 'the lesson gate keeps the attract demo clean (the twin\'s own gate)')
    ok(jsx.includes('g.zigHintT > 60 || (g.tick >> 3) % 2 === 0'), 'the law\'s blink rides HD: solid through 180, 8-tick on/off through the last 60')
    ok(jsx.includes('const Z = hudRects.zig'), 'the drawn lesson reads the contract rect (hudRects.zig — one geometry, #7910 law)')
    ok(jsx.includes('zigLesson: () =>'), 'the harness reads the lesson via __cometHDTest.zigLesson()')
}
// ---------------------------------------------------------------- #11480 toast seat
// Scout round 21: the shared WatchToast's default dock (top 8rem) landed
// exactly on this game's course-name row (39u baseline) and BEST row (48u) —
// the circuit's name was covered for the toast's whole hold on every watch
// seat. The fix continues the #7910 right-column dock chain (pill → minimap
// → toast) and seats the toast below the CONTRACT minimap rect, so the seat
// cannot drift from the measured geometry. The pins hold the seat to that
// law; the browser legs below prove the rects never intersect while the
// toast is up (desktop AND phone).
{
    const jsx = readFileSync(SHARD, 'utf8')
    ok(jsx.includes('const seatTop = hudRects.mini.y + hudRects.mini.h + 8'), '#11480: the toast seat derives from the contract minimap rect (bottom + the 8px gap law, #7910 one-geometry)')
    ok(jsx.includes("left: 'auto', right:"), '#11480: the seat override pins the band to the right column (left:auto cancels the shared left-1/2 centering)')
    ok(jsx.includes("transform: 'none', translate: 'none'"), '#11480: the shared -translate-x-1/2 is cancelled on both channels (Tailwind 4 rides `translate`)')
    ok(jsx.includes('<WatchToast className="absolute z-50" style={toastStyle} />'), '#11480: the WATCH toast rides the game seat via the style prop — the shared component default never moves (other games keep their dock)')
}
// ---------------------------------------------------------------- #9814 callout column
// Scout round 2 (slot c): the center column stacks four sources — the zig
// lesson band (#7927, rows 50..66u), the stall band (#8751, rows 69..85u),
// the player LINK pop (#1690, 14u glyph over its baseline) and the named
// rival readout (#8535, 12u glyph, 16u under the player's). Before the law
// a rival chain paying inside a stall blink overprinted the lesson (scout
// repro: phone landscape 844x390 — "BLAZE LINK x1!" on "STALLED — S /
// STICK-DOWN BACKS OFF") and the zig band and the player pop shared the
// collision the other way. calloutRows (scene.js) is the one cross-family
// law: the pay rows stack 3u under the deepest lesson band on. The gate
// grades every active combination by glyph span, and pins that HD reads the
// lesson WINDOW — a row that moved on the 8-tick blink would strobe.
console.log('the callout column stacking law (#9814, Node half):')
{
    const SPAN = { zig: [50, 66], stuck: [69, 85], wrong: [88, 104], defend: [107, 123] }
    const hit = (a, b) => a[0] < b[1] && b[0] < a[1]
    // #8051 law: a mutant rewrites scene.js AFTER the top-level import cached
    // it — grade the law the file holds NOW, not the cached copy.
    const { calloutRows } = await import(`../src/games/CometDriftHD/scene.js?callrows=${Date.now()}`)
    for (const zig of [false, true]) for (const stuck of [false, true]) for (const wrong of [false, true]) for (const defend of [false, true]) {
        const r = calloutRows({ zig, stuck, wrong, defend })
        const player = [r.player - 14, r.player]
        const rival = [r.rival - 12, r.rival]
        const tag = `zig=${zig} stuck=${stuck} wrong=${wrong} defend=${defend}`
        ok(r.rival - r.player === 16, `calloutRows: the rival row rides 16u under the player's (${tag})`)
        ok(!hit(player, rival), `calloutRows: the two pay rows never share a row (${tag})`)
        if (zig) ok(!hit(player, SPAN.zig) && !hit(rival, SPAN.zig), `calloutRows: with the zig band on, neither pay row overprints it (${tag})`)
        if (zig && !stuck && !wrong && !defend) ok(player[0] - SPAN.zig[1] === 3, `calloutRows: the first pay row stacks 3u under the zig band (${tag})`)
        if (stuck && !wrong && !defend) {
            ok(!hit(player, SPAN.stuck) && !hit(rival, SPAN.stuck), `calloutRows: with the stall band on, neither pay row overprints it (${tag})`)
            ok(player[0] - SPAN.stuck[1] === 3, `calloutRows: the first pay row stacks 3u under the stall band (${tag})`)
        }
        // #10102: the wrong-way band holds the row under the stall band
        // whenever it is lit — the pay rows clear its bottom by the same law.
        if (wrong) {
            ok(!hit(player, SPAN.wrong) && !hit(rival, SPAN.wrong), `calloutRows: with the wrong-way band on, neither pay row overprints it (${tag})`)
            if (!defend) ok(player[0] - SPAN.wrong[1] === 3, `calloutRows: the first pay row stacks 3u under the wrong-way band (${tag})`)
        }
        // #11630: the defend tell holds the row under the wrong-way band
        // whenever it is lit — the pay rows clear its bottom by the same law.
        if (defend) {
            ok(!hit(player, SPAN.defend) && !hit(rival, SPAN.defend), `calloutRows: with the defend tell on, neither pay row overprints it (${tag})`)
            ok(player[0] - SPAN.defend[1] === 3, `calloutRows: the first pay row stacks 3u under the defend tell (${tag})`)
        }
        if (!zig && !stuck && !wrong && !defend) ok(r.player === 66, `calloutRows: no lesson on, the pay rows hold the sky seat (66u) (${tag})`)
    }
    const jsx3 = readFileSync(SHARD, 'utf8')
    ok(jsx3.includes('const callActive = () => ({ zig: g.zigHintT > 0, stuck: g.stuckHintT > 0, wrong: g.karts[0].wrongWay, defend: defendOnNow })'), '#9814: HD reads the lesson WINDOW for the law (the blink phase never moves a row) — #10102: the wrong-way band joins it on the sim\'s lit state — #11630: the defend tell joins it on its own lit state')
    ok(jsx3.includes('const SKY = skyBase(callActive())'), '#9814: the player pop draws off the law')
    ok(jsx3.includes('playerBase: skyBase(callActive())'), '#9814: the readout contract answers off the same law (#7910 one-geometry)')
    const sjs = readFileSync(resolve(HERE, '../src/games/CometDriftHD/scene.js'), 'utf8')
    ok(sjs.includes('export function calloutRows(active)'), '#9814: the law lives in the Node-safe scene module')
}
// ---------------------------------------------------------------- #10102 wrong-way law
// A spin (spinT) leaves the heading free; a player who floors the throttle
// out of a spin runs the loop backwards with the lap clock ticking and
// nothing on the HUD saying so (#10102 gap 1, the README's honest-gap
// bullet). The
// sim now counts backwards ticks against the course tangent (k.wrongT /
// k.wrongWay, dual threshold with decay) and HD flashes the corridor band;
// the lap law (checkpoints) is untouched — this only speaks. Node half: the
// law, the spin gate, the decay — and the source pins for band + contract.
console.log('the wrong-way law (#10102, Node half):')
{
    const g = makeGame(7)
    g.phase = 'race'; g.count = 0
    const P = g.karts[0]
    // seat on the road at idx 40, facing the tangent, rolling
    const p = TRACK.pts[40]
    P.x = p.x; P.y = p.y; P.a = p.a; P.idx = 40; P.hint = 40; P.v = 4
    for (let i = 0; i < 60; i++) step(g, { u: true })
    ok(P.wrongWay === false && P.wrongT === 0, 'forward driving never lights the band')
    // the spin's own aftermath: the donut is not a direction — the law is
    // silent while spinT runs, whatever the heading does
    spin(P, g, 'test', 'itself')
    ok(P.spinT === 45, 'the sim\'s own spin arms (CFG.spinT 45)')
    for (let i = 0; i < 45; i++) step(g, { u: true })
    ok(P.spinT === 0 && P.wrongWay === false, 'the spin itself never lights the band (spinT gate)')
    // the honest repro (#10094 round 6): out of the spin, heading left
    // backwards against the course, throttle floored — seat on the road so
    // the tangent is known, then let the kart run backwards along it. The
    // counter resets with the seat: a spin that ended still rolling backwards
    // legitimately carries its tail ticks (the law counts them), and this leg
    // pins the 36-tick law from a clean count.
    const q = TRACK.pts[40]
    P.x = q.x; P.y = q.y; P.a = q.a + Math.PI; P.idx = 40; P.hint = 40; P.v = 3; P.wrongT = 0
    let lit = -1
    for (let i = 0; i < 80 && lit < 0; i++) { step(g, { u: true }); if (P.wrongWay) lit = i }
    ok(lit >= 35 && lit <= 45, `backwards + throttle lights the band at the 36-tick law (tick ${lit})`)
    // forward again: the decay clears it — no stuck-on band
    P.a = q.a
    let cleared = -1
    for (let i = 0; i < 60 && cleared < 0; i++) { step(g, { u: true }); if (!P.wrongWay) cleared = i }
    ok(cleared >= 0 && cleared <= 40, `turning forward clears the band by decay (tick ${cleared})`)
}
{
    // source pins: the law, the band, and the contract
    const vsrc = readFileSync(SIM, 'utf8')
    ok(vsrc.includes('const backwards = Math.abs(wrap(k.a - tang)) > Math.PI / 2 && k.v > CFG.wrongV && k.spinT === 0'), '#10102: the law reads heading vs course tangent (spin gate, walking-speed gate)')
    ok(vsrc.includes('k.wrongWay = k.wrongWay ? k.wrongT > CFG.wrongOff : k.wrongT >= CFG.wrongOn'), '#10102: dual threshold with decay — a hairpin flick across 90° never strobes the band')
    const jsx4 = readFileSync(SHARD, 'utf8')
    ok(jsx4.includes("const WRONG_TEXT = 'WRONG WAY!'"), '#10102: HD draws the band in the genre\'s standing words')
    ok(jsx4.includes("const wrongOn = st.screen !== 'attract' && P.wrongWay"), '#10102: the band gate keeps the attract demo clean and rides the sim\'s lit state')
    ok(jsx4.includes('wrongLesson: () => ({ t: g.karts[0].wrongT, drawn: wrongDrawn, rect: hudRects.wrong })'), '#10102: HD publishes the band contract (probe, #7910 one-geometry law)')
}

// ---------------------------------------------------------------- #10102 gap 2 readout law
// The gap readout is the sim's ranking law seen from the seat: place±1 on
// rankOrder (#8087), distance in kart lengths (Δodo/KART_LEN — speed-stable;
// seconds would diverge for a stalled pair). Node half: the math (mid-pack,
// leading, trailing, finished ranking, plate agreement) and the KART_LEN
// cross-pin to the HD buggy's own footprint.
console.log('the gap readout law (#10102 gap 2, Node half):')
{
    const foot = BUGGY_FOOT.l / S
    ok(Math.abs(KART_LEN - foot) < 0.5, `KART_LEN (${KART_LEN}) tracks the HD buggy's own footprint (BUGGY_FOOT.l / S = ${foot.toFixed(1)})`)
    const g = makeGame(7)
    g.phase = 'race'; g.count = 0
    const K = g.karts
    // a seated field with known distances: K3 leads, then K1, P, K2, K6, K4
    K[0].odo = 400; K[1].odo = 500; K[2].odo = 300
    K[3].odo = 900; K[4].odo = 100; K[5].odo = 700; K[6].odo = 200
    let G = gapsOf(g, K[0])
    ok(G.ahead === (500 - 400) / KART_LEN && G.behind === (400 - 300) / KART_LEN,
        `mid-pack: the readout is the place±1 odometer delta in lengths (ahead ${G.ahead.toFixed(2)}L, behind ${G.behind.toFixed(2)}L)`)
    K[0].odo = 1000
    G = gapsOf(g, K[0])
    ok(G.ahead === null && G.behind === (1000 - 900) / KART_LEN,
        'leading: no kart ahead (the HUD reads LEAD), the gap behind is live')
    K[0].odo = 50
    G = gapsOf(g, K[0])
    ok(G.behind === null && G.ahead === (100 - 50) / KART_LEN,
        'trailing: no kart behind (the HUD reads --), the gap ahead is live')
    // finished karts crown the order (#8087's score law) — the readout must
    // follow the plate, not the raw odometer
    K[0].odo = 400; K[2].finished = true; K[2].finishT = 100
    G = gapsOf(g, K[0])
    ok(G.ahead === (500 - 400) / KART_LEN && G.behind === (400 - 200) / KART_LEN,
        'a finished kart crowns the order — the readout ranks it above the field like the POS plate does')
    // #11406 (scout round 20): the scout's run read AHEAD 598L against a field
    // already home — a finished place±1 kart freezes its odo at the line, so the
    // delta is a climbing nonsense number for a last-place player. Fresh field,
    // the scout's own shape: player last under a finished field. The flag names
    // that state on the side; the delta stays the true odo figure and the plate
    // law is untouched. (behindDone rides the same flag for law completeness —
    // a finished kart crowns the order, so a LIVE player can never have one
    // below; the gate below proves the reachable side.)
    const gf = makeGame(7)
    gf.phase = 'race'; gf.count = 0
    const KF = gf.karts
    KF[0].odo = 15000
    for (let i = 1; i < 7; i++) { KF[i].odo = 36800; KF[i].finished = true; KF[i].finishT = 6000 + i * 100 }
    let GF = gapsOf(gf, KF[0])
    ok(GF.aheadDone === true && GF.ahead === (36800 - 15000) / KART_LEN && GF.behindDone === false,
        `player last under a finished field: the ahead side is flagged DONE while the delta stays the true frozen-odo figure (${GF.ahead.toFixed(1)}L — the scout's climbing nonsense)`)
    KF[1].finished = false; KF[1].odo = 16000
    GF = gapsOf(gf, KF[0])
    ok(GF.aheadDone === false && GF.ahead === (16000 - 15000) / KART_LEN,
        'a live adjacent ahead: no flag, the delta is the live fight')
    K[0].odo = 50
    // plate agreement: after live ticks (rank runs inside step), every kart's
    // place±1 IS gapsOf's ahead/behind
    K[2].finished = false
    for (let i = 0; i < 30; i++) step(g, { u: true })
    const order = [...K].sort((a, b) => a.place - b.place)
    let agree = true
    for (const k of K) {
        const i = order.indexOf(k)
        const Gk = gapsOf(g, k)
        if (i > 0 && Gk.ahead === null) agree = false
        if (i < order.length - 1 && Gk.behind === null) agree = false
        if (i === 0 && Gk.ahead !== null) agree = false
        if (i === order.length - 1 && Gk.behind !== null) agree = false
    }
    ok(agree, 'after 30 live ticks the readout never disagrees with the POS plate (place±1 = gapsOf ahead/behind)')
    const jsx5 = readFileSync(SHARD, 'utf8')
    ok(jsx5.includes('gap: { x: 2 * u, y: top + 70 * u, w: 66 * u, h: 26 * u }'), '#10102: the gap panel rides one row under the speed column in the contract layout')
    ok(jsx5.includes('gapReadout: () => ({ drawn: gapDrawn, rect: hudRects.gap })'), '#10102: HD publishes the gap contract (probe, #7910 one-geometry law)')
    ok(jsx5.includes("gaps.aheadDone ? 'DONE'"), '#11406: HD names a finished adjacent ahead as DONE — the frozen-odo delta never reaches the panel')
    ok(jsx5.includes("gaps.behindDone ? 'DONE'"), '#11406: the behind side carries the same law')
}
{
    // scout 2026-12-18: the GO! leak. The final crossing RE-ARMS lapStart
    // (sim.js crossing law), so the 40-tick race-start window opens over the
    // cupbreak/cupfinal/end panels and the callout smeared the standings.
    // The callout is the race screen's own; goOff latches any off-race frame
    // that wanted it — the cup check reads it for a non-vacuous proof.
    const jsx = readFileSync(SHARD, 'utf8')
    ok(jsx.includes("goDrawn = goWanted && st.screen === 'race'"), 'the GO! callout belongs to the race screen (scout 2026-12-18 leak)')
    ok(jsx.includes("if (isWatchKey(e)) {\n                    if (cupOn) startCupRace(); else resetTo('race')\n                    st.plan = true"),
        'Y on the attract seats the prover AFTER the reset (#9186 — resetTo wipes st.plan, so a seat before the start dies silently)')
    ok(jsx.includes("if (goWanted && !goDrawn && st.screen !== 'attract') goOff = true"), 'an off-race want latches — the window-opened proof cannot pass vacuously')
    ok(jsx.includes('go: () => ({ drawn: goDrawn, off: goOff, went: goWent })'), 'HD publishes the GO! contract (probe)')
    // scout round 7 (#10184): GO! is the RACE's start call, not the lap's. The
    // crossing law re-arms lapStart on every line pass, so the bare window
    // re-opened at the head of lap 2/3/4 — the lap gate keeps it to lap 0.
    // Cup legs are fresh races, so each leg keeps its own start call.
    ok(jsx.includes("const goWanted = g.phase === 'count' || (g.phase === 'race' && P.lap === 0 && g.tick - P.lapStart < 40)"), 'the GO! window is gated to the race\u2019s first lap (#10184)')
    ok(jsx.includes('if (goDrawn) goWent = true'), 'the opened-witness latches under the lap gate (#10184)')
    // scout round 21 (#11463): FINAL LAP — the race's last lap speaks. The
    // trigger, the voice, the draw gate, the per-run latch and the contract.
    ok(jsx.includes("if (ev.e === 'lap' && ev.who === 'COMET' && ev.lap === LAPS - 1) {"), 'the FINAL LAP clock arms only on the lap event that opens LAPS/LAPS (#11463)')
    ok(jsx.includes("audioController.playTone(1760, 0.1, 'square', 0.09, 0.14)"), 'the final lap wears its own voice above the lap chime (#11463)')
    ok(jsx.includes("finalDrawn = st.screen !== 'attract' && finalAt >= 0 && fAge >= 0 && fAge < 120 && (fAge < 90 || (g.tick >> 3) % 2 === 0)"), 'the FINAL LAP window: 120 ticks, solid 90 then an 8-tick blink (#11463)')
    ok(jsx.includes("hctx.fillText('FINAL LAP', W / 2, Math.round(H * 0.42))"), 'the callout paints center stage in the gold language (#11463)')
    ok(jsx.includes('finalLap: () => ({ drawn: finalDrawn, at: finalAt })'), 'HD publishes the FINAL LAP contract (probe)')
    ok(jsx.split('finalAt = -99; finalDrawn = false // scout round 21 (#11463): the FINAL LAP callout is per-run too').length === 5, 'the latch is per-run on every reset path — the four of them (#11463)')
}

// #11002 (scout round 18): the end table's headline TIME spoke the
// grid-release clock (raw finishT / g.tick) while every other clock a player
// reads — the LAP plate, SPLITS, BEST — is lapStart-relative and lap 1
// re-arms at GO, so the three-second countdown hid inside the total: a full
// race printed a TIME 3.0 s longer than the four splits printed under it, and
// the winner's board row wore the same lie. The sim now anchors the race
// clock (g.raceStart at the GO transition) and every DISPLAYED total goes
// through raceClock(); finishT stays raw for ranking — gaps are differences
// and the countdown cancels in every pair. stateHash never mixes g fields
// beyond tick/phase/rngState, so the seed pins keep their meaning.
console.log('end-table race clock (#11002 — the total sums to its own splits):')
{
    const jsx = readFileSync(SHARD, 'utf8')
    const simsrc = readFileSync(SIM, 'utf8')
    ok(simsrc.includes('g.raceStart = g.tick'), 'the sim anchors the race clock at the GO transition (#11002)')
    ok(simsrc.includes('export const raceClock'), 'the sim publishes the race-clock law')
    ok(jsx.includes('fmtTime(raceClock(g, P.finishT || g.tick))'), 'HD end-table TIME speaks the race clock')
    ok(jsx.includes('fmtTime(raceClock(g, k.finishT))'), 'HD field board winner row speaks the race clock')
    const gp = readFileSync(resolve(HERE, '../src/games/CometDrift/index.jsx'), 'utf8')
    ok(gp.includes('fmtTime(raceClock(g, P.finishT || g.tick))'), 'the GP twin end table speaks the race clock (same law, same lie)')
}

// #8047: the attract-clean HUD law — the GP twin hides the HUD on attract
// (`if (st.screen !== 'attract') drawHud()`); HD called drawHud unconditionally,
// so the demo's own state (0 KM/H through its countdown, a ticking LAP clock,
// POS 7th) painted around the menu as a stale/broken race HUD. The gate must
// sit AFTER the contract layout + wipe (hudRects is read by the probes on any
// screen — #7910's one-geometry law — and drawAttract stacks on the canvas
// without clearing it, #7683) and BEFORE the first instrument panel.
console.log('attract-clean HUD (#8047 — the title rides a clean demo race):')
{
    const jsx = readFileSync(SHARD, 'utf8')
    const AH = "if (st.screen === 'attract') { zigDrawn = false; stuckDrawn = false; goDrawn = false; gapDrawn = false; finalDrawn = false; defendDrawn = false; defendName = null; defendOnNow = false; defendGapPx = -1; return }"
    ok(jsx.includes(AH), 'drawHud is gated on attract — no instrument panel rides the demo (the twin\'s own law)')
    const iLayout = jsx.indexOf('hudRects = layoutOf(u, W, H, TOP)')
    const iWipe = jsx.indexOf('hctx.clearRect(0, 0, W, H)')
    const iGate = jsx.indexOf(AH)
    const iPos = jsx.indexOf('const POSR = { x: 2 * u')
    ok(iGate > 0 && iLayout > 0 && iWipe > 0 && iPos > 0 && iLayout < iWipe && iWipe < iGate && iGate < iPos,
        'the gate rides after the layout + wipe and before the first panel — hudRects cannot drift and the wipe keeps running on attract (#7910/#7683 laws)')
}

// #11903: the race-start call collision — the GO!/count flash owns the screen
// centre while it flashes, and the start pack ALWAYS sits inside the defend
// window (60-460 px), so the ungated tell used to fire on tick 0 of every
// race and overprint the 52 px GO!. One message at a time, the stacking
// law's own: the tell waits for the flash to clear.
console.log('race-start call collision (#11903 — one message at a time at the flag):')
{
    const jsx = readFileSync(SHARD, 'utf8')
    const GATE = 'if (racing && !goDrawn) {'
    ok(jsx.includes(GATE), 'the defend tell waits for the GO!/count flash to clear — an ungated tell overprinted the 52 px GO! on every race start (the start pack is always inside the defend window)')
    const iGate = jsx.indexOf(GATE)
    const iGo = jsx.indexOf("goDrawn = goWanted && st.screen === 'race'")
    const iDef = jsx.indexOf('hctx.fillText(`${defendName} DEFENDS THE INSIDE`')
    ok(iGo > 0 && iGate > iGo && iDef > iGate,
        'the gate rides after the GO call is computed and guards the tell\'s own draw — the panel still names the live state from tick 40 on')
}

// #8059: the course-name HUD law — the GP twin draws COURSE.short under its
// lap plate (CometDrift/index.jsx); HD's race HUD named nothing (the name
// only existed on the attract menu and the end tally), so mid-race the driver
// could not tell which course the camera was swinging through. The row rides
// under the plate outside `if (racing)` — the countdown keeps it — and #10187
// drops it when an end panel is up (the panels name the course themselves and
// the row's halo clipped at the scrim's top edge behind the title); attract
// stays clean behind the #8047 gate above. The BEST row drops 41u -> 48u to
// clear it (the zig band at 50u keeps its 2u gap). The pin carries the
// statement's own indent, so the `if (false)`-prefixed mutant breaks it too
// (#8047's precedent).
console.log('course-name HUD law (#8059 — the race names its course; #10187 drops it behind the end panels):')
{
    const jsx = readFileSync(SHARD, 'utf8')
    const CRP = "\n                hctx.fillText(COURSE.short, Math.round(W / 2), Math.round(TOP + 39 * u))"
    ok(jsx.includes(CRP), 'the course name row is drawn under the LAP plate (COURSE.short, centered, baseline TOP + 39u)')
    const iLap = jsx.indexOf('hctx.fillText(`${PL.lap}  ${PL.clock}`')
    const iCourse = jsx.indexOf(CRP)
    const iRacing = jsx.indexOf('if (racing) {', iCourse)
    ok(iLap > 0 && iCourse > iLap && iRacing > iCourse,
        'the row rides after the plate text and OUTSIDE `if (racing)` — countdown frames keep it, attract stays gated (#8047)')
    const iHalo = jsx.indexOf("hctx.shadowColor = 'rgba(0,0,0,0.7)'", iLap)
    ok(iHalo > 0 && iCourse > 0 && iHalo < iCourse && jsx.slice(iHalo, iCourse).includes('hctx.shadowBlur = 3'),
        'the row carries the dark halo (#7914 readability law — legible over whatever sand the camera swings past)')
    ok((jsx.match(/TOP \+ 48 \* u/g) || []).length === 3 && !jsx.includes('TOP + 41 * u'),
        'the BEST row clears the course row (all three fills at 48u, no 41u remnant; the zig band stays 50u)')
    const iAttractGate = jsx.indexOf("if (st.screen === 'attract') { zigDrawn = false; stuckDrawn = false; goDrawn = false; gapDrawn = false; finalDrawn = false; defendDrawn = false; defendName = null; defendOnNow = false; defendGapPx = -1; return }")
    ok(iAttractGate > 0 && iAttractGate < iCourse,
        "the row sits behind the #8047 attract gate — the menu never sees the race's course name")
    // #10187: the end-panel drop law — the row is gated behind the end panels
    // (the CHAMPION title / the cup break's next-race row name the course;
    // the row's halo clipped at the scrim's top edge behind them), and the
    // shadow reset stays OUTSIDE the guard so a skipped row cannot leak its
    // halo into whatever draws next.
    const iGuard = jsx.indexOf("const endPanel = st.screen === 'end' || st.screen === 'cupbreak' || st.screen === 'cupfinal'")
    const iGuardIf = jsx.indexOf('if (!endPanel) {', iGuard)
    ok(iGuard > 0 && iGuardIf > iGuard && iGuardIf < iCourse,
        "the row is gated behind the end panels (#10187 — the end screens name the course themselves)")
    ok(jsx.slice(iCourse, iCourse + 160).includes('hctx.shadowBlur = 0'),
        'the shadow reset rides outside the guard — a skipped row cannot leak its halo (#10187)')
}

// #10187: the end-screen freeze laws — the LAP plate banks its clock at the
// flag. The contract's tick keeps advancing after g.end (the sim needs its
// clock for hint timers and decay), so the pre-fix running difference read
// the race clock that just finished as still running — behind the frozen
// results, on the one screen the player reads longest. The plate string has
// ONE source: plateOf(), drawn by drawHud and exported to the hook, so what
// the endcheck proves (two samples past the flag) is what paints.
console.log('end-screen freeze laws (#10187 — the plate banks its clock; one plate source):')
{
    const jsx = readFileSync(SHARD, 'utf8')
    const CLOCK = 'const clock = P.finished && P.lapTimes.length ? P.lapTimes[P.lapTimes.length - 1] : Math.max(0, g.tick - P.lapStart)'
    ok(jsx.includes(CLOCK), 'the plate clock banks the last lap at the flag (P.finished draws the banked lap, not the running difference)')
    ok(jsx.includes('const PL = plateOf()') && jsx.includes('hctx.fillText(`${PL.lap}  ${PL.clock}`'),
        'drawHud draws the plate from plateOf() — one source for the drawn plate and the hook')
    ok(jsx.includes('plate: () => plateOf()'),
        'the test hook exports the plate as drawn (the endcheck samples it twice past the flag)')
    const iClock = jsx.indexOf(CLOCK)
    const iHelper = jsx.indexOf('const plateOf = () => {')
    const iHud = jsx.indexOf('const drawHud = () => {')
    ok(iHelper > 0 && iClock > iHelper && iHud > iHelper,
        'plateOf() carries the law and precedes its consumer drawHud (the helper and the hook read one state)')
}

// ---------------------------------------------------------------- bank voices
// #478 item 5: GOLD banks with a rising bell chime the lower tiers never ring.
console.log('bank voices (#478 item 5 — gold bell chime):')
{
    const AV = await import('file://' + AUDIO + '?t=' + Date.now())
    const { bankVoices, GOLD_CHIME, GOLD_BELL } = AV
    const sineTones = (tier) => bankVoices(tier).filter((v) => v.k === 'tone' && v.t === 'sine').map((v) => v.f)
    const chime = sineTones(2)
    ok(GOLD_CHIME.length >= 3, `gold chime is a ${GOLD_CHIME.length}-note arpeggio (not a single blip)`)
    ok(GOLD_CHIME.every((c) => c[2] === 'sine'), 'the chime is pure sine (bell, not a chiptune square)')
    ok(GOLD_CHIME.every((c) => c[1] <= 0.3), 'every chime note is short (<=0.3s) so it rings, not drones')
    ok(GOLD_CHIME.every((c, i) => i === 0 || c[0] > GOLD_CHIME[i - 1][0]), 'the chime ascends (rising ladder to the bell)')
    ok(chime.length === GOLD_CHIME.length && chime[chime.length - 1] === GOLD_BELL && GOLD_BELL >= 3000, `tier 2 rings the full chime topping out on the high G7 bell (${GOLD_BELL}Hz)`)
    ok(bankVoices(0).every((v) => v.t !== 'sine') && bankVoices(1).every((v) => v.t !== 'sine'), 'blue and violet have NO bell — the chime is GOLD-only')
    ok(GOLD_CHIME.every((c, i) => i === 0 || c[4] > GOLD_CHIME[i - 1][4]), 'chime notes arpeggiate (rising delays, not a chord stab)')
    ok(readFileSync(SHARD, 'utf8').includes('bankVoices(ev.tier)'), 'index.jsx drives the COMET bank voices from bankVoices(ev.tier)')
}

// ------------------------------------------------- course-driven sound laws
// Scout round 16 (#10747): the HD twin had the engine bed, bank voices, crowd
// and music but none of GP's three course-driven beds — the held-drift tyre
// scrape, the off-road sand whoosh and the per-course ambience pad. The laws
// are SHARED from GP's engineSfx.js (same machine, same sound); HD's
// index.jsx only accumulates phases and calls AudioController. Node half:
// the laws themselves; source half: HD dispatches all three.
console.log('course-driven sound laws (#10747 — GP scrape/whoosh/ambience ride HD):')
{
    const ES = await import('file://' + resolve(HERE, '../src/games/CometDrift/engineSfx.js') + '?t=' + Date.now())
    const { driftScrape, sandWhoosh, ambienceFor, AMBIENCE, SCRAPE, WHOOSH } = ES
    // scrape: silent with no drift or under min speed; a slide ages — the
    // cutoff falls and the volume grows as the charge grips back.
    ok(driftScrape(0, 8) === null, 'no drift, no scrape')
    ok(driftScrape(30, SCRAPE.minV - 0.5) === null, 'under min speed the tyre is silent')
    const scHot = driftScrape(SCRAPE.maxGrip, 12), scFresh = driftScrape(1, 8)
    ok(scHot.freq < scFresh.freq, `the scrape ages from screech to rumble (cutoff ${scFresh.freq} -> ${scHot.freq}Hz at full grip)`)
    ok(scHot.vol > scFresh.vol, 'the scrape grows louder as the charge grips')
    ok(scHot.period === SCRAPE.period && SCRAPE.period === 4, 'the scrape crackle rides a 4-tick period')
    // whoosh: silent on the road or under min speed; sand drinks the top end,
    // so its ceiling stays far below the scrape floor.
    ok(sandWhoosh(false, 10) === null, 'on the road there is no sand bed')
    ok(sandWhoosh(true, WHOOSH.minV - 0.5) === null, 'crawling off-road is silent')
    const ws = sandWhoosh(true, 12)
    ok(ws.freq === 800 && ws.dur === 0.12, `full-speed sand is a low bed (800Hz, 0.12s)`)
    ok(ws.freq < scHot.freq, 'the sand bed tops out below the scrape floor — the two never blur together')
    ok(WHOOSH.period === 8 && WHOOSH.period > SCRAPE.period, 'the sand bed breathes slower than the scrape')
    // ambience: one pad per palette, all four circuits distinct, the unknown
    // falling back to dusk; every pad stays under the engine voice's level.
    ok(Object.keys(AMBIENCE).length >= 4, `every palette has its own pad (${Object.keys(AMBIENCE).join(', ')})`)
    const freqs = Object.values(AMBIENCE).map((a) => a.freq)
    ok(new Set(freqs).size === freqs.length, 'no two courses share the same air')
    ok(ambienceFor('nowhere').freq === AMBIENCE.dusk.freq, 'an unknown palette falls back to dusk')
    ok(Object.values(AMBIENCE).every((a) => a.vol <= 0.011 && a.period >= 36), 'the pads stay faint and slow — ambience you notice got in the way')
    // source half: HD imports the shared laws and dispatches all three.
    const jsx = readFileSync(SHARD, 'utf8')
    ok(jsx.includes("import { driftScrape, sandWhoosh, ambienceFor } from '../CometDrift/engineSfx.js'"), 'HD shares the laws from GP engineSfx.js — same machine, same sound')
    ok(jsx.includes('let scrapeAcc = 0, whooshAcc = 0, ambAcc = 0'), 'HD accumulates the three phases')
    ok(jsx.includes("if (!live || g.phase !== 'race') { scrapeAcc = 0; whooshAcc = 0; ambAcc = 0; return }"), 'the phases reset outside a live race — no pops banked while parked')
    ok(jsx.includes('const am = ambienceFor(COURSE.palette)'), 'the ambience pad follows the LIVE course binding — it changes with the circuit')
    ok(jsx.includes('audioController.playTone(am.freq, (am.period / 60) * 0.9, am.type, am.vol)'), 'the pad fires on its own period')
    ok(jsx.includes('const sc = driftScrape(P.driftT, P.v)'), 'the scrape law reads the held-drift charge')
    ok(jsx.includes('audioController.playFilteredNoise(sc.dur, sc.vol, sc.freq) } } else scrapeAcc = 0'), 'the scrape fires as filtered noise and its phase clears when the drift ends')
    ok(jsx.includes('const ws = sandWhoosh(P.offroad, P.v)'), 'the whoosh law reads the off-road state')
    ok(jsx.includes('audioController.playFilteredNoise(ws.dur, ws.vol, ws.freq) } } else whooshAcc = 0'), 'the whoosh fires as filtered noise and its phase clears on tarmac')
}

// ------------------------------------------------- tier-climb voice (parity)
// Scout round 17 (#10895): the GP twin chirps every drift-tier CROSSING inside
// a held drift (sim.js's `tier` event); HD consumed the release but never the
// climb, so a 4-lap race stepped the ladder 46 times in silence while the
// sparks and chevrons lit. The twin's law now rides in HD's drain, constants
// and all — same machine, same sound, COMET-only exactly like the twin.
console.log('tier-climb voice (#10895 — GP parity):')
{
    const TIERLINE = "if (ev.e === 'tier' && ev.who === 'COMET') {"
    const SWEEP = "audioController.playSweep(560 + ev.tier * 210, 960 + ev.tier * 280, 0.08, 'square', 0.07)"
    const gp = readFileSync(resolve(HERE, '../src/games/CometDrift/index.jsx'), 'utf8')
    const hd = readFileSync(SHARD, 'utf8')
    ok(hd.includes(TIERLINE) && hd.includes(SWEEP), 'HD voices the tier crossing (handler + the twin\'s sweep constants)')
    ok(gp.includes(SWEEP), 'the sweep constants are the twin\'s own — parity, not a new law')
    ok(hd.includes('tierCens++'), 'the handler feeds the tierVoices census (the #8535 idiom)')
    ok(/tierVoices: \(\) => tierCens/.test(hd), 'the census is published on __cometHDTest for the browser gate')
}

// ---------------------------------------------------------------- chip home
// #11520 scout round 22: HD's chase cam parks the kart bottom-centre of the
// full-bleed canvas, under the type chip's 'bar' home — on phone the pill
// covered the kart for the whole race in both orientations. HD declares the
// top chrome band free (ARCADE left, PAUSE/PADS right, the LAP plate starts
// near 90px) and opts the chip into it. The prop side is padtypecheck's.
console.log('chip top-dock declaration (#11520):')
{
    const hd = readFileSync(SHARD, 'utf8')
    ok(hd.includes('<VirtualControls visible={padOn && !paused && TOUCH} chipTop />'), 'HD opts the type chip into the top chrome band — the kart owns bottom-centre (#11520)')
}

// ---------------------------------------------------------------- race music
// #1001: the desert gets an ORIGINAL synthesized bed under the wheel — a driving
// G-major racer loop registered in the shared MUSIC table and dispatched by
// index.jsx. All Node (no AudioContext): the registry data is the spec, the
// wiring is source-inspected, and a flat/off-key mutant must go red.
console.log('race music (#1001 — original comet bed):')
{
    const AC = await import('file://' + resolve(HERE, '../src/utils/AudioController.js') + '?t=' + Date.now())
    const { MUSIC } = AC
    const M = MUSIC.comet
    ok(!!M, 'MUSIC.comet is registered (the race has a track to start)')
    const L = M ? M.lead.length : 0
    ok(L > 0 && L === M.bass.length && L === M.perc.length, `lead/bass/perc share one grid (${L} steps)`)
    ok(L % 16 === 0, `the loop is a whole number of bars (2 bars @ 16 steps = ${L})`)
    ok(M.step > 0.1 && M.step < 0.2, `resting tempo is an arcade-kart cruise (step ${M.step}s ≈ ${(60 / M.step / 4).toFixed(0)} BPM quarter)`)
    const GMAJOR = new Set([0, 2, 4, 6, 7, 9, 11])
    const notes = [...M.lead, ...M.bass].filter((n) => n > 0)
    ok(notes.every((n) => GMAJOR.has(n % 12)), `every note sits in G major (no out-of-key tones: ${notes.filter((n) => !GMAJOR.has(n % 12)).join(',') || 'none'})`)
    ok(M.lead.some((n) => n > 0), 'the lead carries a melody (not an empty bed)')
    ok(M.lead.filter((n) => n > 0).length >= L * 0.5, `the melody is dense enough to drive (${M.lead.filter((n) => n > 0).length}/${L} steps sounded)`)
    const chordRoots = [0, 8, 16, 24].map((i) => M.bass[i] % 12)
    ok(JSON.stringify(chordRoots) === JSON.stringify([7, 4, 0, 2]), `bass walks the I–vi–IV–V arcade progression G–Em–C–D (${chordRoots.join(',')})`)
    ok(M.bass.some((n) => n > 0) && M.bass.filter((n) => n > 0).length >= L * 0.5, 'the bass pumps (a racing bed needs a driving low end)')
    ok(M.perc.includes(1), 'the bed has a kick on the floor (four-on-the-floor)')
    ok(M.perc.includes(2), 'the bed has hats for drive (not kickless)')
    const kick = M.perc.filter((v) => v === 1).length
    ok(kick >= 8, `kick lands on every beat (four-on-the-floor: ${kick} kicks across ${L} steps)`)
    const src = readFileSync(SHARD, 'utf8')
    ok(src.includes("startMusic('comet')"), "index.jsx starts the comet bed on the green ('comet' track)")
    ok(src.includes('setMusicLevel'), 'index.jsx rides the music bus level by screen (attract bed / race full)')
    ok(src.includes('duckMusic'), 'index.jsx ducks the bed under spins/bumps/gold so the cues peak over it')
    ok(src.includes('setMusicStep'), 'index.jsx lifts the tempo with the player (setMusicStep seam, like SSX/Out Run)')
    ok(M.step === 0.12, `comet step grid pinned to ${M.step}s (deterministic — a retune must be an intentional edit)`)
}

// --------------------------------------------- per-course skin + register (#502)
// HD wore the dusk skin on every circuit: fog, sun, hemi/amb fill, dome stops,
// mesas and the sand floor were dusk constants. A tintFor(palette) table now
// drives the whole scene per course — dusk reproduces the shipped Gulch byte
// for byte, noon runs brighter and cooler with a higher sun, and Sandbank's
// engine winds up on its own register.
console.log('per-course skin + engine register (#502 items 1+6):')
{
    const CT = await import('file://' + SCENE + '?t=' + (Date.now() + 7))
    const { COURSE_TINTS, tintFor, SKY_STOPS, ENV_WASHES, buildMesas: bm } = CT
    const AT = await import('file://' + AUDIO + '?t=' + (Date.now() + 8))
    const { engineRegister } = AT
    const ids = Object.keys(COURSE_TINTS)
    ok(SKY_STOPS.length === 8 && SKY_STOPS[0] === 0 && SKY_STOPS[7] === 1, 'the dome sky ramp has 8 shared stops (0..1)')
    ok(ids.every((id) => COURSE_TINTS[id].sky.length === SKY_STOPS.length), 'every tint carries one colour per sky stop')
    ok(ids.every((id) => COURSE_TINTS[id].sky.every((c) => /^#[0-9a-f]{6}$/i.test(c))), 'all sky stops are 6-digit hex colours')
    const D = tintFor('dusk'); const N = tintFor('noon'); const W = tintFor('dawn')
    ok(D.fog === 0x8a4a3c && Math.abs(D.fogD - 0.0072) < 1e-9, 'the dusk fog is the shipped gulch wash (0x8a4a3c @ 0.0072)')
    ok(D.sun === 0xffc090 && Math.abs(D.sunI - 3.6) < 1e-9 && Math.abs(D.sunElev - 0.12) < 1e-9, 'the dusk sun rides the shipped low-amber law')
    ok(JSON.stringify(D.sky) === JSON.stringify(['#0a1226', '#101a34', '#14203c', '#2c2c56', '#ff9050', '#e07038', '#8a3a28', '#40201a']), 'the dusk dome gradient runs the #11094 ember-to-deep-blue ramp, horizon stops shipped')
    ok(D.mesa === 0x4e222c && D.floor === 0xa87850 && D.starGain === 1 && D.sunWash === 0xffffff, 'dusk keeps mesas, floor, full stars and a colourless sun wash')
    const rgbOf = (v) => [(v >> 16) & 255, (v >> 8) & 255, v & 255]
    const lumOf = (v) => { const [r, g, b] = rgbOf(v); return 0.299 * r + 0.587 * g + 0.114 * b }
    ok(lumOf(N.fog) > lumOf(D.fog), `noon fog is brighter than dusk (#${N.fog.toString(16)} vs #${D.fog.toString(16)})`)
    ok(rgbOf(N.fog)[2] > rgbOf(N.fog)[0] && rgbOf(D.fog)[0] > rgbOf(D.fog)[2], 'noon fog runs cool (blue-dominant) where dusk runs warm (red-dominant)')
    ok(rgbOf(N.hemiSky)[2] > rgbOf(N.hemiSky)[0], 'noon hemi fill is a blue sky, not an ember wash')
    ok(N.sunI > D.sunI, `noon sun pushes harder than dusk (${N.sunI} vs ${D.sunI})`)
    ok(D.sunElev < W.sunElev && W.sunElev < N.sunElev, `the sun climbs dusk -> dawn -> noon (${D.sunElev} < ${W.sunElev} < ${N.sunElev})`)
    ok(N.starGain >= 0 && N.starGain < W.starGain && W.starGain < D.starGain && D.starGain === 1, `stars fade as the sun rises (${D.starGain} -> ${W.starGain} -> ${N.starGain})`)
    ok(new Set(ids.map((id) => COURSE_TINTS[id].mesa)).size === ids.length, 'every course gets its own mesa colour')
    ok(new Set(ids.map((id) => COURSE_TINTS[id].floor)).size === ids.length, 'every course gets its own sand floor')
    ok(new Set(ids.map((id) => COURSE_TINTS[id].sky.join())).size === ids.length, 'every course gets its own dome gradient')
    ok(tintFor('corkscomb') === COURSE_TINTS.dusk && tintFor(undefined) === COURSE_TINTS.dusk, 'unknown palettes fall back to dusk — the Gulch skin never breaks')
    // #12690 scout round 31: DRY LAKE BED's declared palette was never in the
    // table — tintFor('heat') fell back to dusk and the lake bed raced as a
    // third sunset. Coverage is law: every circuit's declared palette carries
    // its own tint AND its own env wash, so a missing palette reddens here at
    // birth instead of shipping a clone sky.
    ok(COURSES.every((c) => !!COURSE_TINTS[c.palette]), 'every circuit palette has its own HD tint — no silent dusk fallback (#12690 lake-bed clone)')
    ok(COURSES.every((c) => !!ENV_WASHES[c.palette]), 'every circuit palette carries its own env wash (#511 law) — the liveries never mirror another sunset')
    const H = tintFor('heat')
    ok(H !== COURSE_TINTS.dusk && H.sunElev > N.sunElev, `the lake bed rides the highest, whitest sun — glare, not another dusk (${H.sunElev} vs noon ${N.sunElev})`)
    ok(lumOf(H.floor) > lumOf(D.floor) && lumOf(H.plateau) > lumOf(D.plateau), 'the lake bed floor and plateau bleach out under the heat sun')
    ok(rgbOf(H.fog)[2] >= rgbOf(H.fog)[0], 'heat fog runs pale-blue, not ember')
    ok(H.starGain < W.starGain, 'the glare hides the stars')
    ok(bm(0x123456).children.every((m) => m.material.color.getHex() === 0x123456), 'buildMesas paints the ring with the course mesa colour')
    ok(bm().children[0].material.color.getHex() === 0x4e222c, 'buildMesas still defaults to the shipped dusk rock')
    ok(engineRegister('dusk') === 1, 'the Gulch keeps its shipped engine pitch (register 1)')
    ok(engineRegister('noon') > engineRegister('dawn') && engineRegister('dawn') > engineRegister('dusk'), `Sandbank winds up the highest register (1 -> ${engineRegister('dawn')} -> ${engineRegister('noon')})`)
    ok(engineRegister('noon') <= 1.25, `the register stays an engine, not a lawnmower (${engineRegister('noon')}x)`)
    ok(engineRegister('nope') === 1, 'unknown courses keep the dusk register')
    const SRC7 = readFileSync(SHARD, 'utf8')
    ok(SRC7.includes('applyCourseTint()') && SRC7.includes('tintFor(COURSE.palette)'), 'index.jsx re-tints the scene from the selected course')
    ok((SRC7.match(/applyCourseTint\(\)/g) || []).length >= 3, 'the tint runs at boot AND on both course-swap paths')
    ok(SRC7.includes('engineRegister(COURSE.palette)'), 'the engine law multiplies by the course register')
}

// ------------------------------------------------- kart ghost + mesa shadows (#1002)
// The asphalt never mirrored: karts read as painted onto the road. The fix is
// the agreed cheap version — a stretched, flattened, livery-darkened GHOST of
// the body under each kart (marked materials only, shared geometry, per-kart
// opacity driven by the loop), plus one baked gradient shadow per mesa riding
// the same world sun line the blob halos hold. The law is pure Node so a
// mutant that breaks either dies here, not in the pixels.
console.log('kart ghost + mesa shadows (#1002):')
{
    const CT = await import('file://' + SCENE + '?t=' + (Date.now() + 51))
    const { GHOST, buildKartGhost, MESA_SHADOW, buildMesaShadows, buildKart, decorateBuggy, SUN_SHADOW, mesaDefs, worldAnchor } = CT
    ok(GHOST.base > 0.3 && GHOST.base < 0.7 && GHOST.dark > 0.2 && GHOST.dark < 0.6,
        `the ghost sits in the smear band (dark ${GHOST.dark}, base ${GHOST.base}) — a reflection, not a second kart`)
    ok(GHOST.flatten < 0.5 && GHOST.stretchMax > 0, 'the ghost is flattened onto the road and stretches along the nose')
    const kart = buildKart(0xff8800, 0xffff00, 0)
    const gh = buildKartGhost(kart)
    const meshes = []
    gh.group.traverse((o) => { if (o.isMesh) meshes.push(o) })
    ok(gh.mats.length === 3 && meshes.length >= 3, `the primitive ghost keeps body + stripe + nose art (${meshes.length} meshes, ${gh.mats.length} materials)`)
    ok(new Set(meshes.map((m) => m.material)).size === gh.mats.length, 'ghost meshes share one material per livery (no per-mesh waste)')
    ok(gh.mats.every((m) => m.transparent && !m.depthWrite && m.opacity === 0), 'ghost materials are transparent, depth-free, and start at opacity 0 (the loop drives them)')
    ok(gh.mats.every((m) => m.color.r < 0.5 && m.color.g < 0.5), 'no ghost material exceeds half-livery brightness')
    // the expectation must take three's sRGB→linear hex pipeline (ColorManagement
    // is on): a naive (byte/255)×dark misses the linearised g channel.
    const wantBody = new THREE.Color(0xff8800).multiplyScalar(GHOST.dark)
    const bodyGh = gh.mats.find((m) => Math.abs(m.color.r - wantBody.r) < 1e-6 && Math.abs(m.color.g - wantBody.g) < 1e-6 && Math.abs(m.color.b - wantBody.b) < 1e-6)
    ok(!!bodyGh, 'the ghost carries a livery-darkened body copy (colour = livery × GHOST.dark)')
    ok(!gh.mats.includes(kart.userData.body), 'the ghost never reuses the live kart material (the real livery must stay full-strength)')
    // the GLB path: decorateBuggy marks body + accent only — tires stay out
    const fake = new THREE.Group()
    for (const name of ['Paint_Orange', 'Accent_Yellow', 'Tire_Black']) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, name }))
        fake.add(mesh)
    }
    const dec = decorateBuggy(fake, 0x336699, 0xffcc00)
    ok(dec.body.userData.ghost === true && fake.children[1].material.userData.ghost === true, 'decorateBuggy marks exactly body + accent for the ghost')
    ok(fake.children[2].material.userData.ghost !== true, 'tires stay out of the ghost (the blob shadow owns the dark)')
    const g2 = buildKartGhost(dec.group)
    ok(g2.mats.length === 2, 'the GLB ghost keeps body + accent only')
    // mesa shadows: one quad per mesa that clears the min length, all locked to
    // the sun line, none of them crossing the track corridor.
    ok(MESA_SHADOW.az === SUN_SHADOW.az, 'the mesa shadow line is the blob-halo line (one shadow direction for the world)')
    const A = worldAnchor()
    const casters = mesaDefs().filter((d) => {
        const r = Math.hypot(d.x - A.cx, d.z - A.cz)
        return Math.min(MESA_SHADOW.lenK * d.h, r - (A.R + MESA_SHADOW.margin)) >= MESA_SHADOW.minL
    })
    const gs = buildMesaShadows(-3.5)
    ok(gs.children.length === casters.length && casters.length >= 10, `${gs.children.length}/${mesaDefs().length} mesas cast (the rest fail the min-length law)`)
    const theta = Math.atan2(-Math.cos(MESA_SHADOW.az), Math.sin(MESA_SHADOW.az))
    ok(gs.children.every((q) => Math.abs(q.rotation.y - theta) < 1e-9), 'every shadow quad rides the fixed sun line (rotation locked to MESA_SHADOW.az)')
    ok(gs.children.every((q) => Math.abs(q.position.y - (-3.5 + MESA_SHADOW.y)) < 1e-9), 'the shadows sink with the course floor (floorY + 0.02)')
    const dx = Math.sin(MESA_SHADOW.az); const dz = Math.cos(MESA_SHADOW.az)
    let law = true; let tip = true
    casters.forEach((d, i) => {
        const r = Math.hypot(d.x - A.cx, d.z - A.cz)
        const L = Math.min(MESA_SHADOW.lenK * d.h, r - (A.R + MESA_SHADOW.margin))
        const q = gs.children[i]
        if (Math.abs(q.geometry.parameters.width - L) > 1e-9 || Math.abs(q.geometry.parameters.height - MESA_SHADOW.wK * d.w) > 1e-9) law = false
        if (Math.hypot(q.position.x - d.x - dx * (L / 2), q.position.z - d.z - dz * (L / 2)) > 1e-9) law = false
        const tipR = Math.hypot(q.position.x + dx * (L / 2) - A.cx, q.position.z + dz * (L / 2) - A.cz)
        if (tipR < A.R + MESA_SHADOW.margin - 1e-9) tip = false
    })
    ok(law, 'length = min(lenK·h, r − R − margin) and width = wK·w, near end rooted at the mesa base')
    ok(tip, 'no shadow tip crosses the track corridor (the #542 margin holds at the far end)')
    ok(gs.children.every((q) => q.material === gs.children[0].material), 'one shared gradient material for the whole ring (baked, not per-mesa)')
    const SRC1002 = readFileSync(SHARD, 'utf8')
    ok(/buildKartGhost\(view\)/.test(SRC1002) && /buildKartGhost\(dec\.group\)/.test(SRC1002), 'index builds the ghost from the primitive AND rebuilds it when the GLB lands')
    ok(SRC1002.includes('buildMesaShadows(floorY, mesaShadowMat)'), 'buildHorizon drops the shadow ring on the course floor')
}

// --------------------------------------- per-course env wash on the liveries (#511 item 2)
// #502 re-tinted sky/fog/lights but the #471 equirect reflection wash stayed a
// dusk constant — noon and dawn karts still mirrored a sunset. The wash now
// rides the palette table; dusk reproduces the shipped canvas byte for byte.
console.log('per-course env wash (#511 item 2 — liveries reflect their own light):')
{
    const CT = await import('file://' + SCENE + '?t=' + (Date.now() + 41))
    const { COURSE_TINTS, ENV_WASHES, envWashFor } = CT
    const ids = Object.keys(COURSE_TINTS)
    ok(JSON.stringify(Object.keys(ENV_WASHES)) === JSON.stringify(ids), 'every palette id carries its own env wash')
    const hex6 = (c) => /^#[0-9a-f]{6}$/i.test(c)
    ok(Object.values(ENV_WASHES).every((w) => w.stops.length === 5 &&
        w.stops.every(([c, at], i) => hex6(c) && (i === 0 ? at === 0 : i === 4 ? at === 1 : at > w.stops[i - 1][1])) &&
        hex6(w.sun[0]) && hex6(w.sun[1])), 'every wash is five ordered stops plus a sun core/fade hex pair')
    const D = envWashFor('dusk')
    ok(JSON.stringify(D.stops) === JSON.stringify([['#101a34', 0], ['#1c2848', 0.36], ['#e07a38', 0.46], ['#8a4428', 0.56], ['#40281c', 1]]) &&
        D.sun.join() === '#ffe6aa,#ff9646' && D.sunX === 88 && D.sunY === 28 && D.sunR === 20,
        'the dusk wash mirrors the #11094 sky (cool zenith, shipped ember horizon, sun at 88/28)')
    const rgbOf = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
    const lumOf = (c) => { const [r, g, b] = rgbOf(c); return 0.299 * r + 0.587 * g + 0.114 * b }
    const hor = (w) => w.stops[2][0]
    const top = (w) => w.stops[0][0]
    const N = envWashFor('noon'); const W = envWashFor('dawn')
    ok(rgbOf(top(N))[2] > rgbOf(top(N))[0] && rgbOf(hor(N))[2] > rgbOf(hor(N))[0], 'noon wash runs cool top-to-horizon (blue-dominant), not ember')
    ok(rgbOf(hor(D))[0] > rgbOf(hor(D))[2], 'dusk horizon stays the shipped warm ember')
    ok(rgbOf(hor(W))[0] > rgbOf(hor(W))[2], 'dawn horizon is warm rose-amber, not blue')
    ok(lumOf(hor(N)) > lumOf(hor(W)) && lumOf(hor(W)) > lumOf(hor(D)), `the wash horizon brightens dusk -> dawn -> noon (${lumOf(hor(D)).toFixed(0)} -> ${lumOf(hor(W)).toFixed(0)} -> ${lumOf(hor(N)).toFixed(0)})`)
    ok(N.sunY < W.sunY && W.sunY < D.sunY, `the reflected sun climbs with the light (canvas y ${D.sunY} -> ${W.sunY} -> ${N.sunY})`)
    ok(new Set(ids.map((id) => ENV_WASHES[id]?.stops.map((s) => s[0]).join() || 'MISSING')).size === ids.length, 'every course reflects its own sky, not one shared gradient')
    ok(envWashFor('nope') === ENV_WASHES.dusk, 'unknown palettes fall back to the dusk wash')
    const SRC7 = readFileSync(SHARD, 'utf8')
    ok(SRC7.includes('paintEnv(COURSE.palette)') && SRC7.includes('envMap.needsUpdate = true'), 'index.jsx repaints the env canvas and bumps the texture on course tint')
    ok(!SRC7.includes('#241432'), 'index.jsx no longer hard-codes the dusk wash — the palette table owns it')
}

// ------------------------------------------ line structures per course (#502 item 2)
// The arch was one shape with a different word on it. Sandbank's landmark is
// now its own: a wide timing-line gantry — twin towers, a flat deck, a truss
// and a three-lamp signal board — while the Gulch (and Corkscomb) keep the
// sandstone span. The 2D attract/race sprite draws the same two silhouettes.
console.log('line structures (#502 item 2 — gantry vs arch per course):')
{
    const SC = await import('file://' + SCENE + '?t=' + (Date.now() + 31))
    const { buildArch, GANTRY_SPAN, GANTRY_DECK_Y } = SC
    const meshes = (grp) => { const out = []; grp.traverse((m) => { if (m.isMesh) out.push(m) }); return out }
    ok(COURSES.find((c) => c.id === 'sandbank').landmark === 'gantry', 'Sandbank declares a gantry landmark')
    ok(COURSES.find((c) => c.id === 'gulch').landmark === 'arch' && COURSES.find((c) => c.id === 'corkscomb').landmark === 'dune', 'the Gulch keeps the sandstone arch, Corkscomb its dune crest (#740)')
    selectCourse('sandbank')
    ok(TRACK.landmark === 'gantry', 'the live TRACK carries the selected course landmark')
    const gt = meshes(buildArch())
    ok(!gt.some((m) => m.geometry.type === 'TorusGeometry'), 'the gantry is not an arch — no semicircular span anywhere')
    const deck = gt.find((m) => m.geometry.type === 'BoxGeometry' && m.geometry.parameters.width >= GANTRY_SPAN - 0.01 && m.geometry.parameters.height <= 0.6)
    ok(!!deck && Math.abs(deck.position.y - GANTRY_DECK_Y) < 1e-6, `a flat timing deck spans the bowl (${GANTRY_SPAN}u wide at y ${GANTRY_DECK_Y})`)
    const towers = gt.filter((m) => m.geometry.type === 'BoxGeometry' && Math.abs(m.position.x) >= 3.2 && m.geometry.parameters.height >= 4)
    ok(towers.length === 2, `twin towers stand outside the wall line on both sides (${towers.map((t) => t.position.x).join(', ')})`)
    const lamps = gt.filter((m) => m.material.emissive && m.material.emissive.getHex() !== 0 && m.material.emissiveIntensity > 0.3)
    ok(lamps.length === 3, `the signal board shows three start lights (${lamps.length})`)
    const distinct = new Set(lamps.map((l) => l.material.color.getHex()))
    ok(distinct.size === 3, 'each signal lamp is its own colour (red/amber/green)')
    const widths = gt.filter((m) => m.geometry.type === 'BoxGeometry').map((m) => m.geometry.parameters.width)
    ok(Math.max(...widths) >= 7, `the gantry reads wider than the arch's ${3.15 * 2}u legs (max box ${Math.max(...widths).toFixed(1)}u)`)
    // #11654 scout r26: the watch-seat "black slab" chase ended as the #9057
    // frame class — an unlit structure face filling the frame under a line
    // pass. The deck is driven under EVERY lap, so its under-pass face must
    // never return to near-black: pin the emissive lift and the metalness law
    // that keeps scenery metal from needing an IBL it does not have.
    ok(deck.material.emissive && deck.material.emissiveIntensity >= 0.2, `the timing deck carries #9057's emissive lift (${deck.material.emissiveIntensity}) — the under-pass face never reads near-black`)
    const hotMetal = gt.map((m) => m.material).filter((m, i, a) => a.indexOf(m) === i && m.metalness > 0.05)
    ok(hotMetal.length === 0, `the scenery metalness law holds on the gantry (${hotMetal.length} materials above 0.05)`)
    selectCourse('gulch')
    ok(TRACK.landmark === 'arch', 'the Gulch resolves to the arch landmark')
    const at = meshes(buildArch())
    ok(at.some((m) => m.geometry.type === 'TorusGeometry'), 'the Gulch keeps its shipped sandstone span')
    ok(at.length !== gt.length, `the two landmarks are structurally distinct (${at.length} arch parts vs ${gt.length} gantry parts)`)
    const SRC8 = readFileSync(resolve(HERE, '../src/games/CometDrift/index.jsx'), 'utf8')
    ok(SRC8.includes("COURSE.landmark === 'gantry'"), 'the 2D renderer branches on the course landmark')
    ok(/gantryFor/.test(SRC8) && /'#d03028', '#e0a030', '#30b048'/.test(SRC8), 'the 2D gantry draws its own towers, deck and signal lamps')
}

// #1867: per-course line structures COMPLETED in HD. Before this, only the
// gantry had a second shape — Corkscomb and Dry Lake starts wore the Gulch's
// arch. The dune must be sculpted from art.js's OWN duneCrest law (same
// silhouette the 2D sprite paints, recomputed here from the import — an
// inlined constant dies) and must open over the live road corridor; the
// windmill must carry its wheel (named, so the loop can spin it off g.tick),
// sails, vane and pad, and stand beyond the wall law's line.
console.log('line structures completed (#1867 — dune + windmill per course):')
{
    const SC = await import('file://' + SCENE + '?t=' + (Date.now() + 131))
    const { buildArch, buildDune, buildWindmill, duneNotch, DUNE_SPAN, DUNE_BASE, DUNE_AMP, WM_H, WM_R, S: SCALE } = SC
    const { duneCrest } = await import('file://' + resolve(HERE, '../src/games/CometDrift/art.js') + '?t=' + (Date.now() + 132))
    const meshes = (grp) => { const out = []; grp.traverse((m) => { if (m.isMesh) out.push(m) }); return out }
    const halfSpan = (geo) => geo.type === 'TorusGeometry' && geo.parameters.arc < Math.PI * 1.5
    const cd = COURSES.find((c) => c.id === 'corkscomb')
    const dl = COURSES.find((c) => c.id === 'drylake')
    ok(cd.landmark === 'dune' && dl.landmark === 'windmill', 'Corkscomb declares the dune, Dry Lake declares the windmill')
    selectCourse('corkscomb')
    ok(TRACK.landmark === 'dune', 'the live TRACK carries the dune landmark')
    const dg = buildArch()
    ok(dg.userData.landmark === 'dune', 'the dispatcher answers the dune course with the dune')
    const dm = meshes(dg)
    ok(dm.length === 1, `the ridge is a single sculpted mesh (${dm.length})`)
    ok(!dm.some((m) => halfSpan(m.geometry)), 'the HD dune keeps no sandstone span')
    const ridge = dg.getObjectByName('duneRidge')
    ok(!!ridge && ridge.geometry.index.count === 48 * 8 * 6, `the ridge is a meshed grid (${ridge ? ridge.geometry.index.count : 0} tris)`)
    if (ridge) {
        const pa = ridge.geometry.attributes.position
        const nk = duneNotch()
        const zs = 0.6 + 0.4 * (4 / 8)
        let lawBad = 0
        let over = 0
        for (let v = 0; v < pa.count; v++) {
            const x = pa.getX(v); const y = pa.getY(v); const z = pa.getZ(v)
            const zsV = 0.6 + 0.4 * ((z + 2.5) / 7)
            let expect = 0
            const a = Math.abs(x)
            if (a > nk) {
                const t = (a - nk) / (DUNE_SPAN / 2 - nk)
                if (t < 1) expect = (DUNE_BASE + DUNE_AMP * duneCrest(t)) * Math.min(1, (1 - t) * 5)
            }
            expect *= zsV
            if (Math.abs(y - expect) > 1e-6) lawBad++ // Float32 buffer — eps must sit under the ripples (0.24u) but over float noise
            if (a < nk - 0.05 && y > 0.01) over++
        }
        ok(lawBad === 0, `every ridge vertex equals art.js's duneCrest law recomputed (${lawBad} deviate)`)
        ok(over === 0, `the dune opens over the road — nothing inside the ${nk.toFixed(1)}u wall notch (${over} intruders)`)
        const dg2 = buildDune()
        const pb = dg2.getObjectByName('duneRidge').geometry.attributes.position
        let same = pa.count === pb.count
        for (let v = 0; same && v < pa.count; v++) if (pa.getX(v) !== pb.getX(v) || pa.getY(v) !== pb.getY(v)) same = false
        ok(same, 'the ridge is deterministic — two builds are byte-identical')
    }
    let maxH = 0; let span = 0
    if (ridge) {
        const pa = ridge.geometry.attributes.position
        let mnx = Infinity; let mxx = -Infinity
        for (let v = 0; v < pa.count; v++) { mnx = Math.min(mnx, pa.getX(v)); mxx = Math.max(mxx, pa.getX(v)); maxH = Math.max(maxH, pa.getY(v)) }
        span = mxx - mnx
    }
    ok(span >= DUNE_SPAN - 0.01, `the ridge reads ${span.toFixed(1)}u wide — a horizon feature, not a sign`)
    ok(maxH >= DUNE_BASE + 0.9 * DUNE_AMP, `the crest stands ${maxH.toFixed(2)}u over the sand`)
    const p0 = TRACK.pts[0]
    ok(Math.abs(dg.position.x - p0.x * SCALE) < 1e-9 && Math.abs(dg.position.z - p0.y * SCALE) < 1e-9
        && Math.abs(dg.rotation.y - (-p0.a + Math.PI / 2)) < 1e-12, 'the ridge sits squared on the start line')
    selectCourse('drylake')
    ok(TRACK.landmark === 'windmill', 'the live TRACK carries the windmill landmark')
    const wg = buildArch()
    ok(wg.userData.landmark === 'windmill', 'the dispatcher answers the windmill course with the windmill')
    const wm = meshes(wg)
    ok(!wm.some((m) => halfSpan(m.geometry)), 'the windmill keeps no sandstone span')
    const wheel = wg.getObjectByName('windmillWheel')
    ok(!!wheel, 'the wheel is a named group the render loop can spin')
    if (wheel) {
        ok(wheel.children.filter((m) => m.geometry.type === 'BoxGeometry' && Math.abs(m.geometry.parameters.height - 2 * WM_R) < 1e-9).length === 4,
            'eight radial arms (four full-length boxes crossing the hub)')
        ok(wheel.children.some((m) => m.geometry.type === 'TorusGeometry' && Math.abs(m.geometry.parameters.radius - WM_R) < 1e-9 && m.geometry.parameters.arc > Math.PI * 1.9),
            'the rim is a full circle, not a span')
        ok(wheel.children.filter((m) => m.geometry.type === 'BoxGeometry' && Math.abs(m.geometry.parameters.width - 0.42) < 1e-9).length === 8,
            'eight sail boards ride the rim')
    }
    ok(!!wg.getObjectByName('windmillVane'), 'the tail vane stands behind the nacelle')
    ok(!!wg.getObjectByName('windmillPad'), 'the mill stands on a concrete pad')
    ok(wm.filter((m) => m.geometry.type === 'BoxGeometry' && Math.abs(m.geometry.parameters.height - 0.045) < 1e-9).length === 20,
        'the lattice tower carries twenty X-braces')
    ok(wm.filter((m) => m.geometry.type === 'BoxGeometry' && Math.abs(m.geometry.parameters.height - 0.05) < 1e-9 && Math.abs(m.geometry.parameters.depth - 0.05) < 1e-9 && m.geometry.parameters.width >= 0.3).length === 8,
        'four girt levels ring the tower both ways')
    const body = wg.getObjectByName('windmillBody')
    const sideReq = Math.max(wallLatAt(0, 1), wallLatAt(0, -1)) * SCALE
    ok(!!body && Math.abs(body.position.x) >= sideReq + 1.5,
        `the mill stands beyond the wall line (${body ? Math.abs(body.position.x).toFixed(2) : '-'}u ≥ ${(sideReq + 1.5).toFixed(2)}u — the lamppost lesson)`)
    let topH = 0
    wg.traverse((m) => { if (m.isMesh) { m.geometry.computeBoundingBox(); topH = Math.max(topH, m.localToWorld(m.geometry.boundingBox.max.clone()).y - wg.position.y) } })
    ok(topH >= WM_H + WM_R, `the wheel tops the tower at ${topH.toFixed(1)}u over the ground`)
    const wg2 = buildWindmill()
    ok(meshes(wg2).length === wm.length, 'the mill is deterministic — two builds match part-for-part')
    const counts = new Set()
    for (const id of ['gulch', 'sandbank', 'corkscomb', 'drylake']) { selectCourse(id); counts.add(meshes(buildArch()).length) }
    ok(counts.size === 4, `all four starts are structurally distinct (${[...counts].sort((u, v) => u - v).join('/')} parts)`)
    const SRC9 = readFileSync(resolve(HERE, '../src/games/CometDriftHD/scene.js'), 'utf8')
    ok(SRC9.includes("if (T.landmark === 'dune') return buildDune(strataMap)")
        && SRC9.includes("if (T.landmark === 'windmill') return buildWindmill(strataMap)"),
    'the dispatcher branches on all four landmarks in scene.js')
    const SRC10 = readFileSync(SHARD, 'utf8')
    ok(SRC10.includes("landmarkWheel = lm.getObjectByName('windmillWheel')")
        && SRC10.includes('landmarkWheel.rotation.z = g.tick * 0.014'),
    'index.jsx spins the wheel off the world clock (tick-driven, pauses with the sim)')
    selectCourse('gulch')
}

// #502 item 3: the Bus Stop braking complex must be SEEABLE, not just graded.
// Sandbank declares a brakeCue fraction range and the HD side paints red/white
// tire-bar walls on the inside of every bend inside it; the other circuits
// keep bare shoulders (no cue, no false advertising).
console.log('braking cue (#502 item 3 — Bus Stop tire bars):')
{
    const SC = await import('file://' + SCENE + '?t=' + (Date.now() + 47))
    const { brakeCueDefs, buildTireBars, TIRE_R } = SC
    const sand = COURSES.find((c) => c.id === 'sandbank')
    ok(Array.isArray(sand.brakeCue) && sand.brakeCue.length === 2 && sand.brakeCue[0] > 0 && sand.brakeCue[1] < 1,
        `Sandbank declares a brakeCue range (${JSON.stringify(sand.brakeCue)})`)
    ok(COURSES.filter((c) => c.id !== 'sandbank').every((c) => !c.brakeCue), 'only Sandbank carries a braking cue')
    selectCourse('sandbank')
    ok(TRACK.brakeCue && TRACK.brakeCue[0] === sand.brakeCue[0], 'the live TRACK carries the brakeCue range')
    const bars = brakeCueDefs()
    ok(bars.length >= 12, `the barrier is a wall, not a hint (${bars.length} tire bars)`)
    const [f0, f1] = sand.brakeCue
    ok(bars.every((b) => b.f >= f0 && b.f <= f1), 'every tire bar sits inside the declared range')
    ok(bars.some((b) => b.side > 0) && bars.some((b) => b.side < 0), 'the bars follow the alternating kinks (both sides appear)')
    ok(bars.every((b, i) => b.color === (i % 2 ? 'white' : 'red')), 'the bars alternate red/white like real tire walls')
    ok(bars.every((b) => b.side === Math.sign(TRACK.pts[Math.round(b.f * TRACK.N)].k)), 'each bar hugs the INSIDE of its bend')
    const grp = buildTireBars(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial())
    const cyls = []
    grp.traverse((m) => { if (m.isMesh && m.geometry.type === 'CylinderGeometry') cyls.push(m) })
    ok(cyls.length === bars.length, `buildTireBars stands every def up as a mesh (${cyls.length}/${bars.length})`)
    ok(cyls.every((m) => Math.abs(m.geometry.parameters.radiusTop - TIRE_R) < 1e-9), 'tires are the declared radius')
    selectCourse('gulch')
    ok(!TRACK.brakeCue && brakeCueDefs().length === 0, 'the Gulch keeps bare shoulders (no cue)')
    selectCourse('sandbank')
}

// #502 item 5: the attract selector shows the SELECTED circuit's shape, and
// the minimap normaliser rebuilds when the course swaps — the circuits'
// bounding boxes differ by nearly 2x, so a frozen Gulch box clipped the wide
// Sandbank/Corkscomb outlines off the map.
console.log('attract preview + per-course map (#502 item 5):')
{
    const SRC9 = readFileSync(SHARD, 'utf8')
    ok(SRC9.includes('if (mapId !== T.id)'), 'HD rebuilds the minimap normaliser when the course changes')
    ok(SRC9.includes('mini-map outline preview') && SRC9.includes('mapNow()'),
        'HD stamps the selected circuit outline on the attract screen')
    ok(SRC9.includes('badge={COURSE.name}'), 'the pause overlay names the chosen circuit (HD)')
    const span = (id) => {
        selectCourse(id)
        let ax = Infinity; let bx = -Infinity; let ay = Infinity; let by = -Infinity
        for (const p of TRACK.pts) { ax = Math.min(ax, p.x); bx = Math.max(bx, p.x); ay = Math.min(ay, p.y); by = Math.max(by, p.y) }
        return Math.max(bx - ax, by - ay)
    }
    const sp = COURSES.map((c) => span(c.id))
    ok(Math.max(...sp) / Math.min(...sp) >= 1.4,
        `courses need per-course maps: spans ${sp.map((v) => Math.round(v)).join(' / ')}`)
    selectCourse('gulch')
}

// #794: the HD title's chevrons must be real thumb-sized buttons on the
// shared #534 contract (selector.js) — symmetric, off-centre, clear of the
// centre start zone, never overlapping, and they flank the MEASURED name.
// --mutate-select collapses the offset onto the centre and MUST redden the
// flank/centre gates.
console.log('attract chevron buttons (#794 — the phone can pick a course):')
{
    const SRC794 = readFileSync(SHARD, 'utf8')
    const SCENE794 = readFileSync(resolve(HERE, '../src/games/CometDriftHD/scene.js'), 'utf8')
    // fresh-import the geometry law so --mutate-select (which rewrites the
    // file AFTER this module's static import cached it) is actually visible.
    const HD_SCENE = new URL('../src/games/CometDriftHD/scene.js', import.meta.url)
    const attractSel = (await import(`${HD_SCENE}?v=${process.argv.includes('--mutate-select') ? Date.now() : 0}`)).attractSelectGeom
    const cases = [[840, 420, 1.0], [640, 360, 0.85], [390, 844, 1.3], [1440, 810, 2.0]]
    let geomOk = true; const geomWhy = []
    for (const [W, H, u] of cases) {
        for (const nameHalf of [40, 90, 160]) {
            const g = attractSel(W, H, u, Math.round(H * 0.5), nameHalf)
            const onScreen = g.left[0] - g.hw >= 0 && g.right[0] + g.hw <= W && g.rowY - g.hh >= 0 && g.rowY + g.hh <= H
            const flank = g.left[0] < W / 2 && g.right[0] > W / 2 && g.left[1] === g.rowY && g.right[1] === g.rowY
            const symmetric = Math.abs(g.left[0] + g.right[0] - W) <= 1
            const thumb = g.hw * 2 >= 48 && g.hh * 2 >= 32
            const noOverlap = g.right[0] - g.hw > g.left[0] + g.hw
            const clamp = Math.round(W / 2 - g.hw - Math.round(2 * u))
            const want = Math.round(nameHalf + 8 * u + g.hw)
            const clearsName = g.off >= Math.round(nameHalf + 4 * u) || clamp < want
            const centreClear = selectorHit(g, Math.round(W / 2), g.rowY) === 0
            const hitL = selectorHit(g, g.left[0], g.left[1]) === -1
            const hitR = selectorHit(g, g.right[0], g.right[1]) === 1
            if (!(onScreen && flank && symmetric && thumb && noOverlap && clearsName && centreClear && hitL && hitR)) {
                geomOk = false
                geomWhy.push(`${W}x${H}@${u} n=${nameHalf}: on=${onScreen} flank=${flank} sym=${symmetric} thumb=${thumb} ovl=${!noOverlap} name=${clearsName} ctr=${centreClear} hits=${hitL}/${hitR}`)
            }
        }
    }
    ok(geomOk, `HD chevron buttons: thumb-sized, symmetric, flanking the name, on-screen, centre stays the start zone${geomWhy.length ? ' — ' + geomWhy.join(' | ') : ''}`)
    // Re-pinned to the #3903/#3906 attract-column geometry (a30b963): rowY
    // 0.47H -> 0.545H and hh 20 -> 16 were deliberate — the width-capped title
    // block left the old row cutting through "DRIFT GP", and the fat box drew
    // rules across the tagline/hint lanes (2*hh = 32 still clears the #534
    // thumb minimum). off/hw untouched: the #534 byte-identity law still holds.
    const gDefaults = selectorGeom(256, 192, 1)
    ok(gDefaults.rowY === Math.round(192 * 0.545) && gDefaults.off === 88 && gDefaults.hw === 32 && gDefaults.hh === 16,
        'the 2D selector defaults are byte-identical after the opts extension (#534 regression, re-pinned to the #3903/#3906 attract-column geometry a30b963)')
    ok(SCENE794.includes('export function attractSelectGeom') && SCENE794.includes("from '../CometDrift/selector.js'"),
        'scene.js places the shared selector contract for HD')
    ok(SRC794.includes('selectorHit(') && SRC794.includes('attractSelectGeom(') && SRC794.includes("e.clientX"),
        'HD hit-tests pointer taps against the chevron boxes')
    ok(SRC794.includes('attractStickTick') && SRC794.includes('STICK_ON') && SRC794.includes('setStick'),
        'HD cycles the course on the analog stick (#534 law ported)')
    ok(/ArrowLeft' \|\| e\.code === 'ArrowRight'/.test(SRC794), 'HD cycles on d-pad Arrow keys on the title')
    ok(SCENE794.includes("'TAP ‹ › TO PICK CIRCUIT"), 'the attract copy teaches the chevron control')
    ok(SRC794.includes('pressFresh') && SRC794.includes('selPress'), 'HD tracks + exposes the chevron press state for the pressable-look gate')
}

// #511 item 4: the attract stack — fractions overlapped the title with the
// letter-spaced course name at lite scale, and the noon name ran under the
// POS panel and minimap at 840x420. attractLayout stacks by glyph box and
// clamps the name to the corridor; these gates pin every clearance.
// --mutate-attract collapses the gap law and MUST redden them.
const ALAW = 'export const ATTRACT_GAP = 6'
const AUTIL = 'export const ATTRACT_GAP = 0.5 /* attractmut */'
let attractmutat = false
if (args.includes('--mutate-attract')) {
    const asrc = readFileSync(SCENE, 'utf8')
    if (!asrc.includes(ALAW)) { console.error('MUTATE_ATTRACT: gap law not found — probing stale code.'); process.exit(2) }
    plant(SCENE, asrc.replace(ALAW, AUTIL))
    attractmutat = true
    console.log('  ..    mutated: attract blocks collide by design — the stack gates MUST report FAILs')
    process.on('exit', () => {
        if (attractmutat) {
            pull(SCENE)
            console.log('  ..    attract mutation restored')
        }
    })
}
console.log('attract control lessons (#10523 — the cycle speaks the player device):')
{
    const AS10523 = await import('file://' + SCENE + '?t=' + (Date.now() + 11))
    const { attractMsgs, ATTRACT_MSGS_DESKTOP, ATTRACT_MSGS_TOUCH } = AS10523
    const d = attractMsgs(false)
    const t = attractMsgs(true)
    ok(d === ATTRACT_MSGS_DESKTOP && t === ATTRACT_MSGS_TOUCH, 'the selector answers the shipped arrays by device')
    ok(d.length === 6 && t.length === 6, 'both cycles keep six messages')
    ok(d.some((m) => m.includes('X GAS')) && d.some((m) => m.includes('SPACE')), 'the desktop cycle still teaches its keys as shipped')
    const KEY = /\b(X|S|SPACE|B|C)\b/
    ok(t.every((m) => !KEY.test(m)), 'the touch cycle carries no keyboard key name at all')
    ok(t.some((m) => m.includes('STICK')) && t.some((m) => m.includes('DRIFT')), 'the touch cycle names the stick and the DRIFT button')
    const SRC10523 = readFileSync(SHARD, 'utf8')
    ok(SRC10523.includes('attractMsgs(TOUCH)'), 'drawHud rides the per-device selector via the game TOUCH flag')
    ok(!SRC10523.includes("'X GAS · S BRAKE · ←→ STEER'"), 'the inline desktop array is gone from index.jsx')
}
console.log('attract stack (#511 item 4 — glyph-box stacking, fitted name corridor):')
{
    const AS = await import('file://' + SCENE + '?t=' + (Date.now() + 9))
    const { attractLayout, ATTRACT_GAP, ATTRACT_UA_MIN } = AS
    ok(ATTRACT_GAP >= 4, `attract blocks keep a real gap (${ATTRACT_GAP}px at u=1)`)
    ok(ATTRACT_UA_MIN >= 0.5, `stack shrink has a readability floor (${ATTRACT_UA_MIN})`)
    const SHARD_SRC5 = readFileSync(SHARD, 'utf8')
    ok(SHARD_SRC5.includes('attractLayout(') && SHARD_SRC5.includes("measureText(spaced)"),
        'the attract screen stacks via the layout law and squeezes the name by measured width')
    const NAMES = { gulch: 'SUNSET GULCH'.length, sandbank: 'SANDBANK SPEED BOWL'.length, corkscomb: 'CORKSCOMB DUNES'.length }
    const SIZES = [[640, 426], [840, 420], [390, 844], [320, 480], [1280, 720], [1512, 982], [768, 1024]]
    let clearOk = true; let fitOk = true; let bandOk = true; let worst = 99; let spill = 0
    for (const [w, h] of SIZES) {
        const u = Math.max(0.85, Math.min(2, Math.min(h / 240, w / 420) * (h > w * 1.4 ? Math.min(1.3, h / 560) : 1)))
        for (const len of Object.values(NAMES)) {
            const A = attractLayout(u, w, h, 3, len)
            const clr = [
                A.name.y - A.name.fs * 0.78 - (A.title.y + A.title.fs * 0.22),
                A.sel.y - A.sel.fs * 0.78 - (A.name.y + A.name.fs * 0.22),
                A.prev.top - (A.sel.y + A.sel.fs * 0.22),
                A.msg.y - A.msg.fs * 0.78 - (A.prev.top + A.prev.size),
                A.best.y - A.best.fs * 0.78 - (A.msg.y + A.msg.fs * 0.22),
                A.blink.y - A.blink.fs * 0.78 - (A.best.y + 2 * A.best.step + A.best.fs * 0.22),
            ]
            worst = Math.min(worst, ...clr)
            if (clr.some((c) => c < 2)) clearOk = false
            const bottom = A.blink.y + A.blink.fs * 0.22
            if (bottom > A.band[1] + 1 || A.title.y - A.title.fs * 0.78 < A.band[0] - 1) bandOk = false
            if (A.name.estW * A.name.fit > A.availW + 1) fitOk = false
            if (A.name.fit < 1) spill += 1
        }
    }
    ok(clearOk, `every attract line clears its neighbour on ${SIZES.length} viewports x 3 course names (worst gap ${worst.toFixed(1)}px >= 2)`)
    ok(bandOk, 'the whole attract column stays inside its band on every viewport')
    ok(fitOk, 'the letter-spaced course name never runs wider than the corridor between the HUD columns')
    ok(spill > 0, `long names genuinely get squeezed where they must (${spill} clamped layouts)`)
    ok(attractLayout(2, 1280, 720, 3, 13).ua === 2 && attractLayout(2, 1600, 900, 3, 13).ua === 2,
        'roomy desktop keeps the shipped scale untouched (no needless shrink)')
}

// #7683: the selector's own band — the chevron boxes were near-transparent
// panels over the 0.55 band scrim, so on a phone the track and roadside
// signage read straight through them and the row floated over the world.
// attractLayout now returns the seating strip (selBand); these gates pin that
// it COVERS the drawn boxes (±SELECT_HH·u, rounded like attractSelectGeom) at
// every viewport and stays 2px clear of the spaced-name lane above and the
// minimap lane below, inside the band. The #794 selector contract is
// untouched — the band is drawn UNDER the boxes, selectorHit never sees it.
console.log('selector seat band (#7683 — the chevrons sit on their own strip):')
{
    const ASB = await import('file://' + SCENE + '?t=' + (Date.now() + 7683))
    const { attractLayout: laySB, SELECT_HH: HHB } = ASB
    const SRCB = readFileSync(SHARD, 'utf8')
    ok(SRCB.includes('A.selBand') && SRCB.includes("rgba(8,10,22,0.85)"),
        'drawAttract paints the opaque seating strip from the layout law')
    const NAMESB = { gulch: 'SUNSET GULCH'.length, sandbank: 'SANDBANK SPEED BOWL'.length, corkscomb: 'CORKSCOMB DUNES'.length }
    const SIZESB = [[640, 426], [840, 420], [390, 844], [844, 390], [320, 480], [1280, 720], [1512, 982], [768, 1024]]
    let seatOk = true; const seatWhy = []
    for (const [w, h] of SIZESB) {
        const u = Math.max(0.85, Math.min(2, Math.min(h / 240, w / 420) * (h > w * 1.4 ? Math.min(1.3, h / 560) : 1)))
        for (const len of Object.values(NAMESB)) {
            const A = laySB(u, w, h, 3, len)
            const SB = A.selBand
            const rowY = Math.round(A.sel.y)
            const hh = Math.max(1, Math.round(HHB * u))
            // Margin 0 on covers: the pad law floors at 0.8px (ua floor 0.55),
            // so a ±0.5 row-rounding margin is unsatisfiable by construction —
            // the honest bar is that the strip COVERS the drawn box edges.
            const covers = SB.top <= rowY - hh && SB.bottom >= rowY + hh
            const inBand = SB.top >= A.band[0] && SB.bottom <= A.band[1]
            const clearName = SB.top >= A.name.y + A.name.fs * 0.22 + 2
            // +0.01: pad is CONSTRUCTED to land exactly on prev.top - 2 when the
            // 2px law binds; the b0-based adds can round the comparison up by an
            // epsilon, and the law's intent is "<= 2px clear", not "< 2px".
            const clearPrev = SB.bottom <= A.prev.top - 2 + 0.01
            const capCover = SB.top <= A.sel.y - A.sel.fs * 0.78 && SB.bottom >= A.sel.y + A.sel.fs * 0.22
            if (!(covers && inBand && clearName && clearPrev && capCover)) {
                seatOk = false
                seatWhy.push(`${w}x${h} n=${len}: cover=${covers} band=${inBand} name=${clearName} prev=${clearPrev} cap=${capCover}`)
            }
        }
    }
    ok(seatOk, `the seat band covers the drawn chevron boxes and clears the name/minimap lanes on ${SIZESB.length} viewports x 3 course names${seatWhy.length ? ' — ' + seatWhy.join(' | ') : ''}`)
    // the pad cap IS the clearance law: at the shrink floor the band still
    // leaves >= 2px to the minimap lane and never swallows the sel caption.
    const thin = laySB(0.85, 320, 480, 3, 18)
    ok(thin.selBand.pad >= 0 && thin.selBand.bottom <= thin.prev.top - 2 + 0.01 && thin.selBand.top <= thin.sel.y,
        'the band pad never eats the minimap clearance, even at the shrink floor')
}

// #4026 (QA art pass, first art(comet-drift-hd) law family): the 1280x720
// attract screen collided in three places the #511 stack never modelled —
// the watch hint rode OVER the centre LAP pill (hint baseline 103 vs pill
// bottom 106), the chevron boxes (±SELECT_HH·u around the sel row) cut
// through the spaced name line, and the boxes flanked COURSE.name measured
// UNSPACED so the drawn 'H D · NAME' spilled over both. These laws reserve
// the pill + hint above the band, the box half-height around the sel line,
// and pin that index.jsx flanks the DRAWN (fitted) name.
console.log('attract column v2 (#4026 — watch pill, chevron boxes, drawn name):')
{
    const AS = await import('file://' + SCENE + '?t=' + (Date.now() + 11))
    const { attractLayout: AL2, attractSelectGeom: ASG2, SELECT_HH: HH2, SELECT_GAP: SG2, hudTop: HT2 } = AS
    ok(typeof AL2 === 'function' && AL2(2, 1280, 720, 3, 13, 160).band[0] === 160 + 36 * 2 + 18 * 0.78 + 4
        && AL2(2, 1280, 720, 3, 13).band[0] === 0.16 * 720,
        'attractLayout honours the HUD top-clearance, default keeps the old band')
    const S2 = readFileSync(SHARD, 'utf8')
    ok(S2.includes('attractLayout(u, W, H, st.top.length, COURSE.name.length, hudTop(safeTop))')
        && S2.includes('attractLayout(hs(), cssW, cssH, st.top.length, COURSE.name.length, hudTop(safeTop))'),
        'both attract layouts (draw + DEV hook) pass the safe-area HUD top')
    // #8986 item 2 (#9005) moved the name off the yellow title line onto the
    // sel row, so the boxes flank the sel-row name measured IN THE SEL FONT
    // (fa(A.sel.fs) is set immediately above the measure) — same intent as the
    // old #4026 law (flank the DRAWN name), new line.
    ok(S2.includes('hctx.font = fa(A.sel.fs)')
        && S2.includes('const selNameW = hctx.measureText(COURSE.name).width'),
        'the chevron boxes flank the drawn sel-row name, measured in the sel font')
    const V2 = [[1280, 720], [640, 426], [840, 420], [390, 844], [320, 480], [1512, 982], [768, 1024]]
    let pillOk = true; let boxOk = true; let flankOk = true; let wp = 99; let wb = 99; let wf = 99
    for (const [w, h] of V2) {
        const u = Math.max(0.85, Math.min(2, Math.min(h / 240, w / 420) * (h > w * 1.4 ? Math.min(1.3, h / 560) : 1)))
        const T0 = HT2(0)
        for (const len of [12, 17]) {
            const A = AL2(u, w, h, 3, len, T0)
            const hintTop = A.band[0] - Math.max(6, 6 * u) - Math.max(8, 9 * u) * 0.78
            wp = Math.min(wp, hintTop - (T0 + 30 * u)); if (hintTop < T0 + 30 * u + 2) pillOk = false
            const hh = HH2 * u
            wb = Math.min(wb, A.sel.y - hh - (A.name.y + A.name.fs * 0.25))
            if (A.sel.y - hh < A.name.y + A.name.fs * 0.25 + 2) boxOk = false
            if (A.prev.top < A.sel.y + hh + 2) boxOk = false
            const nameHalf = A.name.estW * A.name.fit / 2
            const g = ASG2(w, h, u, Math.round(A.sel.y), nameHalf)
            const edge = Math.max(g.left[0] + g.hw, w - (g.right[0] - g.hw))
            wf = Math.min(wf, w / 2 - nameHalf - edge)
            if (w / 2 - nameHalf - edge < 0.5) flankOk = false
        }
    }
    ok(pillOk, `the WATCH hint clears the LAP pill on ${V2.length} viewports (worst +${wp.toFixed(1)}px)`)
    ok(boxOk, `chevron boxes clear the spaced name and the preview row on every viewport (worst +${wb.toFixed(1)}px)`)
    ok(flankOk, `chevron boxes never touch the fitted name corridor (worst +${wf.toFixed(1)}px)`)
}

// #478 item 9 heal mutant: disarm the self-heal — the device-loss gates MUST
// go red under this run (the race must die with the backend, which it mustn't).
const HL2LINE = "if (disposed || (backendName !== 'webgl2' && backendName !== 'webgpu')) return"
const HL2UTIL = 'if (true) return /* healmut */'
let healmutat = false
if (args.includes('--mutate-heal')) {
    const hsrc = readFileSync(SHARD, 'utf8')
    if (!hsrc.includes(HL2LINE)) { console.error('MUTATE_HEAL: heal guard not found — probing stale code.'); process.exit(2) }
    plant(SHARD, hsrc.replace(HL2LINE, HL2UTIL))
    healmutat = true
    console.log('  ..    mutated: the self-heal never rebuilds — the device-loss gates MUST report FAILs')
    process.on('exit', () => {
        if (healmutat) {
            pull(SHARD)
            console.log('  ..    heal mutation restored')
        }
    })
}

// #9257: the presented-frame net. The WebGPU backend has no readback law
// (readPixels answers null/black by spec), so pixelHeartbeat's GL net is
// structurally blind to it — a black-but-alive present healed nothing and
// the player raced a void under the painted sky. The witness reads the
// canvas's OWN captureStream (the presented frame, not a readback), censes
// the lower band on the 120-tick cadence, and 3 consecutive ≥97% near-black
// samples rebuild the classic refuge through the same heal gate. Fail-open:
// no stream, no frames, or a lit census keeps today's net.
console.log('presented-frame net (#9257 — a black-but-alive WebGPU present heals):')
{
    const s92 = readFileSync(SHARD, 'utf8')
    ok(s92.includes("if (disposed || (backendName !== 'webgl2' && backendName !== 'webgpu')) return"), 'the heal gate admits the webgpu backend (the void class) — not only the GL-node backend')
    ok(s92.includes('glCanvas.captureStream ? glCanvas.captureStream(5) : null'), 'the witness reads the canvas captureStream — the presented frame, not a spec-black readback')
    ok(s92.includes("if (backendName !== 'webgpu' || g.tick - prLast < 120) return"), 'the census rides an elapsed-tick cadence and only the webgpu backend')
    ok(s92.includes("if (backendName !== 'webgl2' || g.tick - hbLast < 120) return"), 'the GL net beats by elapsed tick — the %120 edge trigger phase-locks under catch-up jumps (measured: 0 beats in 22 s)')
    ok(s92.includes('const PRESENT_BLACK_FRAC = 0.97') && s92.includes('const PRESENT_BLACK_RUNS = 3'), 'the black-run law: 3 consecutive ≥97% near-black samples (a lit dusk course reads ~2%)')
    ok(/getImageData\(0, 20, 64, 16\)/.test(s92), 'the census reads the LOWER band — the void lives below the horizon, the sky keeps presenting')
    ok(s92.includes('healIfNeeded(\'presented black frames\')'), 'the census heals through the one refuge path (buildLegacy), not a second renderer')
    ok(s92.split('disarmPresentWitness()').length >= 3, 'the witness disarms on heal AND unmount (no leaked stream/video)')
    ok(s92.includes('presentCensus: () => ({'), 'the census is a QA probe (the gate can watch the net arm, run and heal)')
    ok(s92.includes('new Uint8Array(4 * 4 * 4)'), 'the net reads 4x4 RGBA at the CORRECT size — the 16-byte allocation made every read INVALID_OPERATION (measured: err 1282)')
    ok(s92.includes('for (let i = 0; i < buf.length; i += 4) lum += buf[i] + buf[i + 1] + buf[i + 2]'), 'the black law sums RGB only — alpha-blind summing read opaque black as 16x255 and never healed (measured: lum 4080)')
    ok(s92.includes("const cands = [glCanvas.getContext('webgl2'), glCanvas.getContext('webgl'), nodeGL]"), 'the canvas context is the first witness — it is the presented surface; the stashed node context answered a DIFFERENT buffer (measured: lit gray vs exact black)')
}

// ------------------------------------------- 2D bloom fallback for the refuge (#1016)
console.log('2D bloom fallback for the refuge tier (#1016):')
{
    const cam = new THREE.PerspectiveCamera(62, 2, 0.1, 400)
    cam.position.set(0, 1.26, 12)
    cam.lookAt(0, 0.5, -4.2)
    cam.updateMatrixWorld()
    const rgb = (h) => { const c = new THREE.Color(h); return { r: c.r, g: c.g, b: c.b } }
    const GOLD = { x: 0, y: 0.4, z: 0, ...rgb(0xffd23c), f: 1 }
    const discs = bloomDiscs([GOLD], cam, 840, 420)
    ok(discs.length === 1 && discs[0].a > 0.1 && discs[0].r > 4 && discs[0].r < 96,
        `a gold head projects into one live additive disc (r ${discs[0]?.r.toFixed(1)}px a ${discs[0]?.a.toFixed(2)})`)
    ok(bloomDiscs([{ x: 0, y: 0.4, z: 0, ...rgb(0x48b8ff), f: 1 }], cam, 840, 420).length === 0, 'blue never glows (linear luma 0.43 < the gate)')
    ok(bloomDiscs([{ x: 0, y: 0.4, z: 0, ...rgb(0xb878ff), f: 1 }], cam, 840, 420).length === 0, 'violet never glows (linear luma 0.31 < the gate)')
    ok(bloomDiscs([{ ...GOLD, z: 20 }], cam, 840, 420).length === 0, 'heads behind the camera are culled')
    ok(bloomDiscs([{ ...GOLD, x: 40 }], cam, 840, 420).length === 0, 'heads off-frame are culled')
    const many = Array.from({ length: 90 }, (_, i) => ({ ...GOLD, x: (i % 9 - 4) * 0.6, z: -1 - (i % 7) }))
    const capped = bloomDiscs(many, cam, 840, 420)
    ok(capped.length === 48 && capped[0].r >= capped[47].r, `90 heads collapse to the 48-disc budget, near-first (r ${capped[0]?.r.toFixed(1)} ≥ ${capped[47]?.r.toFixed(1)})`)
    ok(JSON.stringify(bloomDiscs(many, cam, 840, 420)) === JSON.stringify(capped), 'the law is deterministic (same heads, same discs)')
    const near = bloomDiscs([GOLD], cam, 840, 420)[0]
    const far = bloomDiscs([{ ...GOLD, z: -8 }], cam, 840, 420)[0]
    ok(far.r < near.r, `the glow shrinks with distance (near ${near.r.toFixed(1)}px → far ${far.r.toFixed(1)}px)`)
    const sp = makeStreakPool(8, {})
    sp.spawn(0, 0.4, 0, 0, 0, -0.02, 14, 0xffd23c)
    sp.spawn(0, 0.4, 0, 0, 0, -0.02, 14, 0x48b8ff)
    ok(sp.glowEntries(BLOOM2D_MIN_LUMA).length === 1, 'the streak pool hands out only the gold head')
    const pp = makePool(8, 0.1)
    pp.spawn(0, 0.4, 0, 0, 0, 0, 14, 0xffd23c)
    pp.spawn(0, 0.4, 0, 0, 0, 0, 14, 0x48b8ff)
    ok(pp.glowEntries(BLOOM2D_MIN_LUMA).length === 1, 'the spark pool filters the same way')
    ok(BLOOM2D_MIN_LUMA > 0.43 && BLOOM2D_MIN_LUMA < 0.68, `the gate sits above blue and below gold (${BLOOM2D_MIN_LUMA})`)
}

// ---- #8285: the near-camera law ------------------------------------------------
// The placement law clears the track points and the sim clamp but not the
// envelope the chase camera sweeps in the run-off (220-300px) — the stands'
// inner edge is 338px, pit buildings 360px, so an escaping kart drags the
// camera against a structure's back panel and the frame loses the road. The
// cull law hides a prop whose footprint + margin contains the camera; the
// gates pin both directions: culled in the run-off, never on the line.
{
    const { camCullHit, camCulls, CAM_CULL_MARGIN_PX, landmarkCullHit } = await import('../src/games/CometDriftHD/scenery.js')
    ok(CAM_CULL_MARGIN_PX === 50, 'the cull margin is the measured 50px — line-side props keep >=20px of headroom at the racing line')
    const pit = { x: 470, z: 0, r: 143 }
    ok(camCullHit(300, 0, pit) === true, 'the escape camera (run-off, 170px from the pit centre) culls the pit')
    ok(camCullHit(470 - (143 + CAM_CULL_MARGIN_PX) - 1, 0, pit) === false, 'one px beyond footprint+margin the pit stands')
    ok(camCullHit(200, 0, { x: 252, z: 0, r: 48 }) === false, 'the thin line-side family never culls — a barrier at the sand-skim (200px lateral) stands: no popping mid-race')
    ok(camCullHit(200, 0, { x: 252, z: 0, r: 48 }, true) === true, 'past the wall clamp (band) the same barrier culls — the pin-escape eye rides over, not against, its board')
    const line = [{ x: 252, z: 0, r: 48 }, { x: 250, z: 0, r: 60 }, { x: 300, z: 0, r: 56 }, { x: 470, z: 0, r: 143 }, { x: 430, z: 0, r: 106 }]
    ok(camCulls(216, 0, line).every((v) => !v), 'the certified line\'s widest sand-skim (216px lateral) culls nothing')
    ok(JSON.stringify(camCulls(300, 0, line)) === JSON.stringify(camCulls(300, 0, line)), 'the law is deterministic')
    const hd = readFileSync(SHARD, 'utf8')
    ok(hd.includes('ch.visible = !camCullHit(cx, cz, c, band)'), 'index.jsx applies the cull law to every prop group each frame')
    ok(hd.includes('camCullHit, landmarkCullHit, CULL_BIG_R, SCENERY_CULL_R, clampPx } from'), 'index.jsx imports the law from scenery.js')
    ok(hd.includes('const band = Math.abs(nCull.lat) > clampPx + 2'), 'the band opens only past the sim wall clamp — on the line the no-pop law is byte-identical')
    // the pin-escape crane: scout repro (straight into Gulch's first sweeper)
    // pinned the kart at lat 220 and the clamped eye at 227 — inside the thin
    // line-side band. Cull alone left ground-at-feet; the crane lifts the eye
    // over the wall tops between camera and kart so the frame keeps road.
    ok(hd.includes('if (Math.abs(P.lat) > clampPx + 2 && Math.abs(nCamC.lat) > clampPx + 2)'), 'the crane fires only when kart AND camera are past the clamp — the certified line never trips it')
    ok(hd.includes('needCrane = Math.max(0, top + 1.4 - (hp + baseUp))'), 'the crane lifts the eye 1.4u over the wall tops between camera and kart')
    const sc = readFileSync(resolve(HERE, '../src/games/CometDriftHD/scenery.js'), 'utf8')
    ok(sc.includes('m.userData.cull = { x: e.wx, z: e.wz'), 'every prop group — primitives and shelf clones alike — carries its footprint circle')
    // #10279: the landmark gate. SANDBANK's gantry straddles the line (towers
    // +/-210px, deck +/-228px at 4.6u) and rides trackGroup — outside the
    // props-only loop above — so a run-off escape pinned the eye against its
    // steel (rayAt #9aa0a8 at 1-4u). Band-only: the run-off eye culls it, the
    // line never pops it (the gate is the start structure, driven under).
    ok(landmarkCullHit(0, 299, { x: 0, z: 0, r: 320 }, true) === true, 'the run-off escape eye (skirt ~320px on the line) culls the gantry')
    ok(landmarkCullHit(0, 299, { x: 0, z: 0, r: 320 }, false) === false, 'on the line the gantry never culls — it is the start structure, driven under every lap')
    ok(landmarkCullHit(0, 600, { x: 0, z: 0, r: 320 }, true) === false, 'run-off far past the line reads the gantry as scenery, not slab')
    selectCourse('sandbank')
    const gantryR = Math.max(wallLatAt(0, 1), wallLatAt(0, -1)) + 20
    const seatLat = Math.max(wallLatAt(0, 1), wallLatAt(0, -1)) - 1
    selectCourse('gulch')
    ok(gantryR >= 300 && gantryR <= 340, `the gantry record's r is the skirt the eye can reach at the line (${gantryR})`)
    ok(landmarkCullHit(0, seatLat, { x: 0, z: 0, r: gantryR }, true) === true, "the scout's seated run-off eye (wallLat-1) culls the gantry with the shipped record's r")
    ok(hd.includes('landmarkGroup.visible = !landmarkCullHit('), 'index.jsx applies the band-only landmark law to the course landmark each frame')
    ok(hd.includes("if (TRACK.landmark === 'gantry')"), 'only the gantry carries the footprint cull record — the arch legs do NOT clear the run-off band (#10580 falsified that claim); the sightline law culls them instead')
    ok(sc.includes('export const landmarkCullHit'), 'scenery.js exports the landmark law (pure data in, pure booleans out)')
    // #10279 second law: the towers' footprint. The scout's disease pose was a
    // wall-hug AT the line (seated sL-i12: 45px from the left tower centre,
    // lat -186 — INSIDE the clamp band), so the band-only skirt law above does
    // not reach it: the tower face itself is the slab. Band-independent
    // footprint (r 60 + the 50 margin): the point-blank face culls at any lat,
    // while a clean approach passes 210px between the towers and never pops.
    const tower = { x: 0, z: 0, r: 60 }
    ok(camCullHit(45, 0, tower, true) === true, "the scout's wall-hug eye (45px from a tower centre) culls that tower's face")
    ok(camCullHit(109, 0, tower, true) === true, 'inside footprint+margin (110px) the tower face culls')
    ok(camCullHit(111, 0, tower, true) === false, 'one px past footprint+margin the tower stands — the pop boundary is the measured reach')
    ok(camCullHit(210, 0, tower, true) === false, 'a clean line approach passes 210px from each tower centre: the gate never pops on the line')
    ok(camCullHit(45, 0, tower, false) === false, 'the thin tower record (r 60 < CULL_BIG_R) stands on the band-only path — the apply line passes band=true to make the footprint band-independent')
    ok(hd.includes('for (const t of landmarkTowers) t.visible = !camCullHit(cx, cz, t.userData.cull, true)'), 'index.jsx applies the band-independent tower footprint law each frame')
    ok(hd.includes("t.userData.cull = { x: p0.x + ux * s * 210, z: p0.y + uy * s * 210, r: 60 }"), 'each tower record sits on its own world centre (line +/- perp*210) with the face-reach r')
    ok(hd.includes("lm.getObjectByName('gantryTowerL')"), 'index.jsx hangs the records on the named tower meshes')
    const scn = readFileSync(resolve(HERE, '../src/games/CometDriftHD/scene.js'), 'utf8')
    ok(scn.includes("t.name = s < 0 ? 'gantryTowerL' : 'gantryTowerR'"), 'buildGantry names the towers so the records can find them')
    ok(scn.includes('t.add(foot)'), 'the foot rides as a tower child — hiding a tower hides its foot, no floating plinth')
}

// ---- #10447: the trackside naming pass + band-only skirt ------------------------
// The #8285 loop walks propsGroup only, and rayAt answered `Mesh` for the
// trackGroup families: the SCENERY cactus/spire items and the tire bars rode
// unnamed with no footprint record — a run-off eye pinned against one watched
// it fill the frame (scout witnesses: a red tire-bar sign at 29 km/h with the
// kart invisible, a brown spire slab across the portrait half, a white strata
// wall owning the landscape frame). The naming pass gives every family a name
// and a footprint circle; the skirt is the #10279 band-only landmark law — on
// the line byte-identical no-pop, past the clamp the eye culls the slab it
// rides against. rayAt grows a full-chain `vis` flag because three's Raycaster
// does not skip hidden meshes: without it a census reads already-culled props
// as the occluders that own the frame.
{
    const { SCENERY_CULL_R, camCullHit, landmarkCullHit } = await import('../src/games/CometDriftHD/scenery.js')
    const { SCENERY } = await import('../src/games/CometDrift/track.js')
    ok(SCENERY_CULL_R.cactus === 40 && SCENERY_CULL_R.spire === 60, 'the plateau-rim family carries footprint circles keyed by its real kinds (cactus/spire)')
    ok(SCENERY.length > 0 && SCENERY.every((s) => s.kind === 'cactus' || s.kind === 'spire'), `the live course's scenery is exactly the mapped family (${SCENERY.length} items — a new kind needs an explicit radius, the ||60 fallback is a gap not a law)`)
    const spire = { x: 0, z: 0, r: SCENERY_CULL_R.spire }
    ok(landmarkCullHit(45, 0, spire, false) === false, 'on the certified line even a point-blank spire stands — the no-pop law holds byte-identical')
    ok(landmarkCullHit(45, 0, spire, true) === true, 'past the wall clamp the eye pinned against the spire face culls it — the slab stops owning the frame')
    ok(camCullHit(109, 0, spire, true) === true && camCullHit(111, 0, spire, true) === false, 'the pop boundary is the measured reach (109 culls, 111 stands at r 60 + the 50 margin)')
    ok(landmarkCullHit(30, 0, { x: 0, z: 0, r: SCENERY_CULL_R.cactus }, true) === true, 'the slim cactus record culls a point-blank eye too — band-only, not radius-only')
    const hd47 = readFileSync(SHARD, 'utf8')
    const sc47 = readFileSync(resolve(HERE, '../src/games/CometDriftHD/scenery.js'), 'utf8')
    const sn47 = readFileSync(resolve(HERE, '../src/games/CometDriftHD/scene.js'), 'utf8')
    ok(hd47.includes('for (const t of trackCullables) t.visible = !landmarkCullHit(cx, cz, t.userData.cull, band)'), 'index.jsx applies the band-only skirt to the trackside families each frame')
    ok(hd47.includes('it.name = `sc-${sc.kind}`'), 'every SCENERY item is named sc-<kind> — rayAt attributes instead of answering Mesh')
    ok(hd47.includes('it.userData.cull = { x: sc.x, z: sc.y, r: SCENERY_CULL_R[sc.kind] || 60 }'), 'every SCENERY item carries its footprint circle in track px, the same space as the loop')
    ok(hd47.includes("tireBars.name = 'tireBars'") && hd47.includes('for (const bar of tireBars.children) trackCullables.push(bar)'), 'the tire bars ride under a named group and each bar enters the skirt list')
    ok(sn47.includes("m.name = 'tireBar'") && sn47.includes('m.userData.cull = { x: b.x, z: b.z, r: 40 }'), 'buildTireBars names every bar and gives it a footprint circle — the red sign witness had neither')
    ok(hd47.includes("wallLM.name = 'wallL'") && hd47.includes("wallRM.name = 'wallR'") && hd47.includes("plateLM.name = 'plateauL'") && hd47.includes("plateRM.name = 'plateauR'"), 'the terrain ribbons are named — the census can attribute the strata/plateau families instead of guessing at Mesh')
    ok(sc47.includes("g.name = 'propsGroup'") && sc47.includes('m.name = e.id'), 'the props group and every prop (primitives and shelf clones alike) carry names — no chain reads Scene/Group/Group/Mesh any more')
    ok(hd47.includes('for (let o = h.object; o; o = o.parent) if (!o.visible) { vis = false; break }'), 'rayAt answers full-chain visibility — three does not skip hidden meshes, so a census cannot read culled ghosts as the occluders')
}

// ---- #8535: the named chain readout pins --------------------------------
{
    const src = readFileSync(SHARD, 'utf8')
    ok(src.includes('rLinkAt = g.tick; rLinkN = ev.n; rLinkWho = ev.who'),
        "the drain tracks every payer — the field's link events set the rival readout state")
    ok(src.includes('`${rLinkWho} LINK x${rLinkN}!`'),
        "the readout names the driver that paid (the twin's label law, #5769)")
    ok(!src.includes('Math.round(TOP + 44 * u)'),
        'the player callout left the HUD row — no 14u glyph over the course-name/BEST rows')
    ok(src.includes('const SKY = skyBase(callActive())') && src.includes('playerBase: skyBase(callActive()), rivalBase: skyBase(callActive()) + Math.round(16 * hs())'),
        'both chain pops seat in the sky band and readout() answers from the same geometry law (#9814: the seat IS the calloutRows law)')
}

// ---- #8542: the camera wall-band law ------------------------------------------
// The #8285 law hides props AROUND the camera but never considered the terrain
// ring itself: a spin against the wall swung the trailing eye OUTSIDE the band
// (the scout's pin-spin repro lost kart and road for ~1-2 s — the ring's back
// panel filled the frame). updateCamera now clamps the camera's lateral to a
// 20px skirt outside wallLatAt. The skirt is not 0: riding just outside the
// band is legitimate and shipped — the #8285 run-off escape and its cull
// gate's seat (12.7px out, eye lifted over the wall top) live there — while
// the spin swing is the order of magnitude that breaks the frame. The live
// law is the browser pair below (the spin never rides past the skirt; the
// seated pose is untouched); here the source pins say the law exists and
// fires ONLY past the skirt. No geometry sweep: a first draft demanded solid
// ground at wallLatAt + 20 on every point/side and found voids on 3 courses —
// but the eye's height comes from the track plane, never the ground under
// it, and the #8285 run-off escape already rides outside the terrain edge by
// design. A void under a clamped eye is the shipped look, not a defect.
{
    const hd = readFileSync(SHARD, 'utf8')
    ok(hd.includes('const camCap = wallLatAt(nCam.i, nCam.lat >= 0 ? 1 : -1) + 20'), 'index.jsx clamps the chase camera lateral to the wall-band skirt (#8542)')
    ok(hd.includes(CWALL_L), 'the clamp fires only past the skirt — on the racing line it is the identity')
}

// ---- #8967: the off-road seat law ------------------------------------------
// The scout (slot c) drove off the racing line on every viewport and the frame
// said so: a kart in the sand sank up to its cage on the low side of a banked
// sweep, and lay at the corner's bank angle on flat sand on the high side —
// the sunken cages read as black debris on the run-off (the phone portrait and
// landscape legs and the desktop manual run all caught it). The seat used to
// extrapolate the road's camber linearly (roadRollYAt) and keep the road's bank
// roll (-roadRollAt) at ANY lateral, while the DRAWN run-off (gutterGeo, #530)
// eases from the bowl's roll at the kerb edge to flat at the cliff foot.
// seatRollYAt/seatBankAt now follow the surface the gutter paints. This law
// grades both against gutterGeo's own two edges, re-derived here so the check
// never reads the law's code; the seat under test is a cache-busted import so
// --mutate-seat grades the planted body.
{
    const seatUrl = new URL('../src/games/CometDriftHD/scene.js', import.meta.url).href
    const seat = await import(`${seatUrl}?seatlaw=${MUTATE_SEAT ? 'mut' : 'live'}`)
    const drawnRoll = (i, lat) => {
        const p = TRACK.pts[i]
        const side = lat < 0 ? -1 : 1
        const al = Math.abs(lat)
        const kr = kerbOuterAt(i, side)
        const rb = S * Math.tan(p.bank)
        if (al <= kr) return lat * rb
        const w = wallOffSideAt(i, side)
        const t = Math.min(1, Math.max(0, (al - kr) / Math.max(1e-6, w - kr)))
        return (side * kr * rb + 0.045) * (1 - t) + 0.045 * t
    }
    let worst = 0, worstAt = '', wound = 0, drift = 0
    // the browser gates below seed the page's kart from TRACK.pts[40] of the
    // course THIS process last selected — the sweep must put it back or the
    // seeds land off the page's track and every drift gate reads zero.
    const seatLawCourse = TRACK.id
    for (const c of COURSES) {
        selectCourse(c.id)
        const n = TRACK.pts.length
        for (let i = 0; i < n; i += 7) {
            for (const side of [-1, 1]) {
                const kr = kerbOuterAt(i, side)
                const w = wallOffSideAt(i, side)
                // on the road the seat is the road itself — the identity
                const onLat = side * kr * 0.5
                if (Math.abs(seat.seatRollYAt(i, onLat) - roadRollYAt(i, onLat)) > 1e-9) drift++
                if (Math.abs(seat.seatBankAt(i, onLat) + TRACK.pts[i].bank) > 1e-9) drift++
                // past the kerb: the seat rides the drawn gutter surface, and
                // the bank roll eases to flat with it (the same t, re-derived)
                for (const f of [0.15, 0.5, 0.85]) {
                    const lat = side * (kr + (w - kr) * f)
                    const d = Math.abs(seat.seatRollYAt(i, lat) - drawnRoll(i, lat))
                    if (d > worst) { worst = d; worstAt = `${c.id}@${i} side ${side} f ${f}` }
                    const t = Math.min(1, Math.max(0, (Math.abs(lat) - kr) / Math.max(1e-6, w - kr)))
                    if (Math.abs(seat.seatBankAt(i, lat) + TRACK.pts[i].bank * (1 - t)) > 1e-9) drift++
                    // non-vacuity: the old linear seat really did diverge here
                    if (f > 0.5 && Math.abs(lat * S * Math.tan(TRACK.pts[i].bank) - drawnRoll(i, lat)) > 0.15) wound++
                }
            }
        }
    }
    selectCourse(seatLawCourse)
    ok(worst <= 0.02, `the off-road seat rides the drawn gutter surface (worst ${worst.toFixed(4)}u at ${worstAt || 'n/a'})`)
    ok(drift === 0, `the on-road seat is the camber identity and the run-off roll eases to flat with the surface (${drift} drifts)`)
    ok(wound > 0, `the law is not vacuous — the old linear seat diverged past 0.15u on ${wound} band samples`)
    const hd = readFileSync(SHARD, 'utf8')
    ok(hd.includes('seatRollYAt(k.idx, k.lat || 0)'), 'index.jsx seats the kart Y through the seat law (#8967)')
    ok(hd.includes('seatBankAt(k.idx, k.lat || 0)'), 'index.jsx eases the kart roll through the seat law (#8967)')
}

// ---- #9866: the run-off frame laws ------------------------------------------------
// The portrait run-off gap (CometDriftHD#0): a kart seated past the #8542
// wall-band clamp (the deterministic seat — runoffSeat, lat = wallLatAt - 1,
// the sand side of the wall law) plus the sim's OWN spin slides the chase
// eye off the kart's column, and the narrow portrait slit (~32° hfov at
// 390x844) turns the lateral slide into a kart out of frame — measured
// pre-law: |kartNdc.x| 3.84 at 390x844 on the clamp-reconstruction frames,
// 1.72 on the crash shake alone. Two pure laws in scene.js spend the seat
// (RUNOFF_SEAT = 0.5 NDC): seatScale caps the shake's lateral jitter at the
// seat's own offset; blendForAngle pulls the aim to the kart by the least
// unit-direction blend that lands it AT the seat angle. Both are aspect
// arithmetic, not a flag: wide aspects absorb every shipped amplitude
// (desktop's seat offset is 4.68u — past the spin's 4.4u half-amplitude),
// so desktop/landscape are the identity by construction. The browser pair
// (cometdrifthdphonecheck's run-off audit) grades the composed result on
// both aspects; here the law arithmetic is graded against its own measured
// anchor, and the residual law across the whole angle range. --mutate-runoff
// kills both bodies; these gates MUST report a FAIL under that run.
{
    const runoffUrl = new URL('../src/games/CometDriftHD/scene.js', import.meta.url).href
    const m = await import(`${runoffUrl}?runofflaw=${MUTATE_RUNOFF ? 'mut' : 'live'}`)
    const P = 390 / 844, L = 844 / 390, D = 1280 / 720
    ok(m.RUNOFF_SEAT === 0.5 && m.RUNOFF_LOOK === 11 && m.RUNOFF_B === 4.55 && Math.abs(m.RUNOFF_VTAN - Math.tan((64 * Math.PI) / 360)) < 1e-12,
        'the seat law constants (seat 0.5 NDC, trail 4.55u, look 11u, vfov pinned at 64)')
    // the anchor: the pre-law browser measured shake 13.8 (half-amplitude
    // d = 13.8 * 0.55 / 2 = 3.795u) at |kartNdc.x| 1.723 on 390x844
    const anchor = m.shakeNdc(3.795, P)
    ok(anchor > 1.6 && anchor < 1.85, `the shake NDC anchor matches the pre-law browser measurement (formula ${anchor.toFixed(3)} vs measured 1.723)`)
    ok(anchor > 1, 'non-vacuous: the pre-law shake alone read PAST the frame edge (|x| > 1) on portrait')
    // wide aspects absorb: landscape's curve peak sits under the seat
    // outright; desktop's offset lands past every shipped amplitude
    ok(m.seatOffset(0.5, L) === Infinity, 'landscape absorbs the seat curve entirely (the peak sits under the seat)')
    const offD = m.seatOffset(0.5, D)
    ok(offD > 4.4 && offD < 5.0, `desktop's seat offset sits past the spin's half-amplitude (${offD.toFixed(3)}u > 4.4u — every shipped shake is absorbed)`)
    const offP = m.seatOffset(0.5, P)
    ok(offP > 0.9 && offP < 1.0, `portrait's seat offset is finite and small (${offP.toFixed(3)}u)`)
    // every shipped amplitude is the identity on the wide aspects
    ok(m.seatScale(4.4, 0.5, L) === 1 && m.seatScale(4.4, 0.5, D) === 1 && m.seatScale(1.925, 0.5, D) === 1,
        'desktop/landscape identity: every shipped shake amplitude (spin 4.4u, bump 1.9u) is absorbed')
    const sSpin = m.seatScale(4.4, 0.5, P)
    ok(sSpin > 0 && sSpin < 0.5, `portrait scales the spin jitter to the seat (x${sSpin.toFixed(3)} at d 4.4u)`)
    ok(m.seatScale(0.5, 0.5, P) === 1, 'a jitter under the seat offset is the identity (no over-trim)')
    // the seat NDC identity: tan(seatAngle)/(vtan*aspect) === seat, every aspect
    let ndcDrift = 0
    for (const asp of [0.3, P, D, L, 3.5]) {
        const got = Math.tan(m.seatAngle(0.5, asp)) / (m.RUNOFF_VTAN * asp)
        if (Math.abs(got - 0.5) > 1e-9) ndcDrift++
    }
    ok(ndcDrift === 0, 'the seat angle reads exactly the seat NDC at every aspect (the law spends the budget it names)')
    // the residual law across the whole range: the blended axis lands AT the
    // seat angle, never past it; f stays in [0,1]; identity below sa
    let rangeBad = 0, idBad = 0
    for (const asp of [0.3, P, D, L, 3.5]) {
        const sa = m.seatAngle(0.5, asp)
        if (m.blendForAngle(sa * 0.5, 0.5, asp) !== 0) idBad++
        for (let th = sa + 1e-4; th <= Math.PI; th += 0.005) {
            const f = m.blendForAngle(th, 0.5, asp)
            if (!(f >= 0 && f <= 1 + 1e-12)) { rangeBad++; continue }
            // unit-direction blend, then normalized: the residual angle is at
            // most the one whose cosine is (1-f)cos(theta) + f
            const cosPsi = (1 - f) * Math.cos(th) + f
            if (cosPsi < Math.cos(sa) - 1e-12) rangeBad++
        }
    }
    ok(rangeBad === 0, `the aim blend lands the kart at the seat angle for every miss in (sa, pi] at every aspect (${rangeBad} violations)`)
    ok(idBad === 0, 'the aim blend is the identity below the seat angle (wide aspects never fire)')
    ok(m.blendForAngle(Math.PI, 0.5, P) > 0.99, 'a kart behind the axis blends to the kart itself (f -> 1)')
    // source pins: the laws are wired, the shake's vertical stays shipped,
    // and the repro rides the sim's own path (not forceSpin's silent spinT)
    const hd = readFileSync(SHARD, 'utf8')
    ok(hd.includes('RUNOFF_SEAT, seatScale, blendForAngle'), 'index.jsx imports the run-off laws from scene.js')
    ok(hd.includes('const sLat = s * seatScale(s / 2, RUNOFF_SEAT, camera.aspect)'), 'the crash shake lateral is aspect-scaled through the seat law')
    ok(hd.includes('camera.position.y += (jit(g.tick * 2.7) - 0.5) * s * 0.7'), 'the crash dip (vertical shake) stays shipped — the vfov is pinned, it is aspect-invariant')
    ok(hd.includes('blendForAngle(Math.acos(cosT), RUNOFF_SEAT, camera.aspect)'), 'the aim blend fires on the horizontal miss against the seat angle')
    ok(hd.includes('runoffSeat: () =>') && hd.includes('spinNow: () =>'), 'the deterministic run-off seat and the sim-helper spin hooks exist')
    const simSrc = readFileSync(SIM, 'utf8')
    ok(simSrc.includes('export function spin('), 'the sim exports its own spin helper (the repro rides the real path)')
}

// ---------------------------------------------------------------- browser
if (!SKIP_BROWSER) {
    const { launch, openGame: openGameRaw, requireDevServer, throttleCPU } = await import('./lib/harness.mjs')
    // #12920: --throttle N runs every page under CDP CPU throttling — the
    // slow-machine family reproduced on any box. The hook cap scales with the
    // rate so a throttled boot is not mistaken for a missing hook.
    const openGame = async (browser, opts) => {
        const page = await openGameRaw(browser, { ...opts, hookWait: Math.max(opts.hookWait ?? 15000, 15000 * Math.max(1, THROTTLE)) })
        if (THROTTLE > 1) await throttleCPU(page, THROTTLE)
        return page
    }
    const BASE = process.env.HD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift-hd`
    // pixel assertions need the WebGL2 backend: a WebGPU canvas answers black
    // to 2D drawImage/getImageData. The game defaults to WebGPU (verified on
    // the compositor via screenshots); the harness pins the fallback it
    // advertises for phones, and checks both backends boot.
    const URL = BASE + (BASE.includes('?') ? '&' : '?') + 'gl=webgl2'
    console.log(`browser (${URL}):`)
    requireDevServer(BASE)
    const browser = await launch()
    const page = await openGame(browser, { url: URL, viewport: { width: 840, height: 420 }, hook: '__cometHDTest', wait: 500 })
    try {
        await page.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        const backend = await page.evaluate(() => window.__cometHDTest.backend())
        ok(backend === 'webgl2' || backend === 'webgl2-legacy', `WebGL2 fallback backend active for pixel checks (${backend})`)

        // #9186 scout gate: the attract's green pill promises
        // `Y — WATCH THE PROVEN ROUTE` — a bare Y on the title must start the
        // run AND seat the certified prover (the ▶ button's one-tap law).
        // Pre-fix the key fell through the attract branch into a blind manual
        // race. Isolated on its own page so the gates below keep page one's
        // untouched flow.
        const yPage = await openGame(browser, { url: URL, viewport: { width: 840, height: 420 }, hook: '__cometHDTest', wait: 500 })
        await yPage.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await yPage.waitForTimeout(300)
        await yPage.keyboard.press('KeyY')
        await yPage.waitForTimeout(500)
        const ySeat = await yPage.evaluate(() => ({ screen: window.__cometHDTest.screen(), watching: window.__cometHDTest.watching() }))
        ok(ySeat.screen === 'race' && ySeat.watching === true, `Y on the attract seats the proven route instead of a blind race (screen ${ySeat.screen}, watching ${ySeat.watching})`)
        await yPage.waitForFunction(() => window.__cometHDTest.fx().v > 2, null, { timeout: 8000 }).catch(() => {})
        const yV = await yPage.evaluate(() => window.__cometHDTest.fx().v)
        ok(yV > 2, `the seated prover drives itself off the grid (v ${yV.toFixed(2)})`)
        await yPage.close()

        // #13191 scout round 33: a seated lap is not the player's lap. The
        // record gate used to key off who === 'COMET' + live alone, so a
        // player who only ever watched banked the seat's lap as their BEST and
        // top-3, it survived reload, and the title advertised a time they
        // never drove (no reset path existed). This leg sits in the seat, lets
        // the prover complete a lap, and demands the record stay empty — with
        // the non-vacuous half proving the seat really did lap (the event
        // exists; the record simply refuses it). --mutate-seatlap drops the
        // !st.plan half and reddens the second gate.
        const sPage = await openGame(browser, { url: URL, viewport: { width: 840, height: 420 }, hook: '__cometHDTest', wait: 500 })
        await sPage.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await sPage.evaluate(() => {
            try { localStorage.removeItem('arcade.cometHD.bestLap'); localStorage.removeItem('arcade.cometHD.topLaps') } catch { /* private mode */ }
        })
        await sPage.keyboard.press('KeyY')
        let sLapped = true
        await sPage.waitForFunction(() => window.__game.state().lap >= 1, null, { timeout: 60000 }).catch(() => { sLapped = false })
        const sRec = await sPage.evaluate(() => ({
            lapEv: (window.__cometHDLog || []).some((e) => e.e === 'lap' && e.who === 'COMET'),
            best: localStorage.getItem('arcade.cometHD.bestLap'),
            top: localStorage.getItem('arcade.cometHD.topLaps'),
        }))
        ok(sLapped && sRec.lapEv, `the seated prover really completed a lap — the non-vacuous half (lapped ${sLapped}, lap event ${sRec.lapEv})`)
        ok(sRec.best === null && sRec.top === null, `a WATCH-seat lap never banks as the player's record (best ${sRec.best}, top ${sRec.top})`)
        await sPage.close()

        // #478 item 1: the legacy refuge must run WITHOUT the post chain, but
        // #1016: it must carry the 2D additive bloom fallback in its place.
        const chainPinned = await page.evaluate(() => window.__cometHDTest.fxChain())
        ok(chainPinned.mode === 'bloom-2d' && chainPinned.pipeline === false, `post chain absent on the pinned legacy path — the 2D fallback takes over (mode ${chainPinned.mode}, ${chainPinned.backend})`)
        const bloomDom = await page.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => (
            c.dataset && c.dataset.hdbloom === '1' ? 'bloom'
                : c.dataset && c.dataset.hdgl === '1' ? 'legacy'
                    : /pointer-events-none/.test(c.className) ? 'hud' : 'gl'
        )))
        ok(bloomDom.indexOf('bloom') > bloomDom.lastIndexOf('gl') && bloomDom.indexOf('bloom') < bloomDom.indexOf('hud'),
            `the bloom overlay sits above the GL canvas, under the HUD (${bloomDom.join(' < ')})`)

        // #7683: the seat band is PAINTED, not just laid out — sample the HUD
        // overlay (2D, readable any time) where the strip and the chevron box
        // ride. The strip point (centre column, 2px under the strip top — the
        // boxes flank the centre, the name lanes clear it) must be near-black
        // whatever the scenery behind does, and the box point must carry the
        // cyan panel tint OVER the strip (the non-vacuous half: without the
        // strip painted under it the box would composite bright, not tinted).
        const seatPx = await page.evaluate(() => {
            const t = window.__cometHDTest
            const A = t.attract(); const G = t.selector()
            if (!A || !A.selBand || !G) return null
            const SB = A.selBand
            const W = t.view().w
            const strip = t.hudPixel(W / 2, Math.round(SB.top) + 2)
            const box = t.hudPixel(G.left[0] + G.hw * 0.5, G.rowY)
            return { SB, G, strip, box, geomOk: Math.abs(SB.cy - G.rowY) <= 1 && SB.boxHalf === G.hh }
        })
        ok(!!seatPx && seatPx.geomOk, 'the live selector geom and the layout seat band agree (cy, box half)')
        ok(!!seatPx && seatPx.strip.r + seatPx.strip.g + seatPx.strip.b < 130,
            `the seat strip reads near-black where the scenery shows through it (rgb ${seatPx ? `${seatPx.strip.r},${seatPx.strip.g},${seatPx.strip.b}` : 'n/a'})`)
        ok(!!seatPx && seatPx.box.b - seatPx.strip.b >= 10,
            `the chevron box paints its cyan panel over the strip (box b ${seatPx ? seatPx.box.b : 'n/a'} vs strip b ${seatPx ? seatPx.strip.b : 'n/a'})`)

        // scout round 8 (#10220): the chevron IS the button's face, and on a
        // phone the boxes are the only course control (#794) — but the face was
        // an 11px glyph in an ~88px thumb-sized box: a speck over the tint the
        // player never sees. Sample both box interiors on a 2px grid: the ‹ ›
        // ink must own a visible share of the box. The 13% panel tint
        // composites at g≈35 over the strip, so it reads zero ink; the old
        // glyph read ~10 samples, the box-sized vector stroke reads 95–99.
        const chevPx = await page.evaluate(() => {
            const t = window.__cometHDTest
            const G = t.selector()
            if (!G) return null
            const out = []
            for (const c of [G.left, G.right]) {
                let ink = 0; let scanned = 0
                for (let gx = c[0] - G.hw + 4; gx <= c[0] + G.hw - 4; gx += 2) {
                    for (let gy = G.rowY - G.hh + 4; gy <= G.rowY + G.hh - 4; gy += 2) {
                        const p = t.hudPixel(gx, gy); scanned++
                        if (p.a >= 200 && p.g >= 150 && p.b >= 150) ink++
                    }
                }
                out.push({ ink, scanned })
            }
            return out
        })
        ok(!!chevPx && chevPx.every((b) => b.ink >= 30),
            `the ‹ › chevrons draw at box size, not glyph specks (${chevPx ? chevPx.map((b) => `${b.ink}/${b.scanned}`).join(' and ') : 'n/a'} ink samples per box; the old 11px glyph read ~10)`)

        // scout 2026-12-20 (#9347): the attract course preview must READ over
        // the live scene — an opaque dark seat under a near-opaque cyan circuit
        // line (the 2D twin stamps its preview on its own panel; HD's old 32%
        // hairline vanished over the sunset). Sample the drawn rect on a 2px
        // grid: the seat must dominate it with dark-opaque pixels (a ≥ 220,
        // rgb sum < 150 — the line may cross any corner, so no single sample)
        // and the line must read bright cyan. The old hairline composites at
        // a ≈ 82: it reads zero dark-opaque and zero cyan — both fail.
        const prevPx = await page.evaluate(() => {
            const t = window.__cometHDTest
            const P = t.attractPrev ? t.attractPrev() : null
            if (!P || !P.drawn || !P.rect) return null
            const R = P.rect
            let cyan = 0; let dark = 0; let scanned = 0
            for (let gx = R.x + 2; gx <= R.x + R.w - 2; gx += 2) {
                for (let gy = R.y + 2; gy <= R.y + R.h - 2; gy += 2) {
                    const p = t.hudPixel(gx, gy); scanned++
                    if (p.a >= 200 && p.b >= 170 && p.g >= 140 && p.b - p.r >= 50) cyan++
                    else if (p.a >= 220 && p.r + p.g + p.b < 150) dark++
                }
            }
            return { R, cyan, dark, scanned }
        })
        ok(!!prevPx && prevPx.dark >= Math.floor(prevPx.scanned * 0.25),
            `the preview seat is opaque and near-black over the scenery (${prevPx ? `${prevPx.dark}/${prevPx.scanned}` : 'n/a'} dark-opaque samples; the old hairline read 0)`)
        ok(!!prevPx && prevPx.cyan >= 6,
            `the circuit line reads as bright cyan on the seat (${prevPx ? `${prevPx.cyan}/${prevPx.scanned}` : 'n/a'} samples)`)

        // #477: the authored dune buggy GLB must actually replace the primitive
        // fallback (proves the async swap + material-clone + rig wiring run in a
        // browser, not just in the Node contract).
        try {
            await page.waitForFunction(() => window.__cometHDTest.modelLoaded(), null, { timeout: 15000 })
            ok(true, 'authored dune_buggy.glb swapped in for the primitive kart')
        } catch {
            ok(false, 'authored dune_buggy.glb swapped in for the primitive kart')
        }

        const pixels = async () => page.evaluate(() => {
            const src = document.querySelector('canvas')
            const cv = document.createElement('canvas')
            cv.width = 160; cv.height = 90
            const x = cv.getContext('2d')
            x.drawImage(src, 0, 0, 160, 90)
            const d = x.getImageData(0, 0, 160, 90).data
            let min = 255; let max = 0
            const uniq = new Set()
            for (let i = 0; i < d.length; i += 4) {
                const l = (d[i] + d[i + 1] + d[i + 2]) / 3
                min = Math.min(min, l); max = Math.max(max, l)
                uniq.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`)
            }
            return { min, max, uniq: uniq.size }
        })
        await page.waitForTimeout(600)
        const p1 = await pixels()
        ok(p1.max - p1.min > 60 && p1.uniq > 12, `canvas draws a real world, not black/flat (luma ${p1.min}..${p1.max}, ${p1.uniq} colors)`)

        await page.keyboard.press('Space')
        await page.waitForTimeout(150)
        ok(await page.evaluate(() => window.__cometHDTest.screen()) === 'race', 'any key leaves attract for the race')

        await page.evaluate(() => { window.__cometHDTest.game().count = 1 })
        await page.keyboard.down('KeyX')
        await page.waitForFunction(() => window.__cometHDTest.fx().v > 4.5, null, { timeout: 4000 }).catch(() => {})
        await page.waitForTimeout(120)
        const vHeld = await page.evaluate(() => window.__cometHDTest.fx().v)
        ok(vHeld > 4.5, `gas accelerates the buggy past the drift threshold (v ${vHeld.toFixed(2)})`)

        // #1016: the refuge's payoff — gold streak heads must light the 2D
        // additive overlay (the node chain's job, done cheaply here).
        // #12920: the fallback is frame-paced and the heads live 12 TICKS — a
        // one-shot feed() on a machine that cannot keep up dies inside the
        // same catch-up batch (the sim outruns the heads' life before any
        // paint frame sees them; the baseline measured 0 discs over 13
        // frames). Drive the pinned treadmill instead: hold the gold drift,
        // step the sim tick by tick (the loop latch freezes decay while it
        // is held), and the loop's own paintBloom catches the frozen heads
        // on its next frame — at any fps. The dark gate below gets the same
        // treatment: release, drop the gold, and wait for a paint frame with
        // no live heads instead of a blind 260 ms.
        await page.evaluate(() => window.__game.release())
        await page.evaluate(() => {
            const t = window.__cometHDTest
            const P = t.game().karts[0]
            for (let i = 0; i < 6; i++) {
                P.charge = Math.max(P.charge, 170); P.spinT = 0; P.offroad = false; P.boostT = 0
                t.bloom2d().feed()
                window.__game.step({ up: true, right: true, a: true }, 1)
            }
        })
        await page.waitForFunction(() => {
            const b = window.__cometHDTest.bloom2d()
            return b.discs > 0 && b.pixels > 2000
        }, null, { timeout: 15000 }).catch(() => {})
        const b2 = await page.evaluate(() => window.__cometHDTest.bloom2d())
        ok(b2.on === true && b2.mode === 'bloom-2d', `the refuge runs the 2D bloom fallback (on ${b2.on}, mode ${b2.mode})`)
        ok(b2.discs >= 1 && b2.frames > 0, `gold streaks feed the fallback discs (${b2.discs} discs painted over ${b2.frames} frames)`)
        ok(b2.pixels > 2000, `the overlay really glows additively (alpha-sum ${b2.pixels})`)
        await page.evaluate(() => {
            window.__game.release()
            const P = window.__cometHDTest.game().karts[0]
            P.driftT = 0; P.charge = 0; P.boostT = 0
        })
        await page.waitForFunction(() => {
            const b = window.__cometHDTest.bloom2d()
            return b.discs === 0 && b.pixels === 0
        }, null, { timeout: 15000 }).catch(() => {})
        const b2dry = await page.evaluate(() => window.__cometHDTest.bloom2d())
        ok(b2dry.discs === 0 && b2dry.pixels === 0, `the fallback goes dark when the gold runs out (${b2dry.discs} discs, alpha-sum ${b2dry.pixels})`)

        // #481 item 2/3 in pixels: the blob steers with the kart heading, and
        // the brake lamps put hot red into the frame only when braking.
        {
            const follow = await page.evaluate(() => {
                const t = window.__cometHDTest.shadowBlob()
                const P = window.__cometHDTest.game().karts[0]
                return { parts: t.parts, err: Math.abs(t.rotY - (Math.PI / 2 - P.a)) }
            })
            ok(follow.parts === 2 && follow.err < 0.05, `blob shadow rides the kart heading in the live loop (${follow.parts} passes, rot err ${follow.err.toFixed(4)} rad)`)
            const glowCoast = await page.evaluate(() => window.__cometHDTest.brakeGlow())
            await page.keyboard.down('KeyS')
            await page.waitForTimeout(300)
            const glowBrake = await page.evaluate(() => window.__cometHDTest.brakeGlow())
            await page.keyboard.up('KeyS')
            ok(glowBrake >= 1.5 && glowCoast <= 0.4, `brake command drives the lamp material idle→blaze (${glowCoast} → ${glowBrake}) in the live loop`)
        }

        // slalom with drift held: serpentine keeps the kart on the asphalt,
        // and charge accrues through the whole weave (steer never hits 0)
        // drift through the contract loop: deterministic, no key-timing jitter
        // (the old keyboard slalom sank into the sand on BOTH old and new sims
        // depending on puppeteer key timing — it proved nothing). Drift legs
        // are separated by 3-tick steer-neutral gaps: pre-#471 code released
        // the drift in every gap (charge never reached 50, no bank); with the
        // apex grace the hold survives and the release banks blue.
        await page.keyboard.up('Space')
        await page.keyboard.up('KeyX')
        {
            const t = (await import('../src/games/CometDrift/track.js')).TRACK
            const p = t.pts[40]
            await page.evaluate(() => window.__game.release())
            const s = await page.evaluate(() => window.__game.snapshot())
            const P = s.karts[0]
            P.x = p.x; P.y = p.y; P.a = p.a; P.idx = 40; P.hint = 40; P.v = 6; P.lapStart = -9999
            P.spinT = 0; P.driftT = 0; P.charge = -1; P.boostT = 0; P.offroad = false
            await page.evaluate((ss) => window.__game.restore(ss), s)
            // treadmill like the Node ladder: pin the kart each tick so the
            // curved drift path can't wander into a wall and spin (which would
            // clear the charge). Only the grace law is under test here.
            const leg = (ticks, extra) => page.evaluate(({ x, y, a, ticks, extra }) => {
                const P = window.__cometHDTest.game().karts[0]
                for (let i = 0; i < ticks; i++) {
                    P.x = x; P.y = y; P.a = a; P.idx = 40; P.hint = 40; P.v = Math.min(P.v, 7.5)
                    window.__game.step({ up: true, ...extra }, 1)
                }
            }, { x: p.x, y: p.y, a: p.a, ticks, extra })
            let mid = { driftT: 0, charge: -1 }
            for (let i = 0; i < 6; i++) {
                await leg(12, { right: true, a: true })
                await leg(3, { a: true })
                mid = await page.evaluate(() => window.__game.state())
            }
            const midFx = await page.evaluate(() => window.__cometHDTest.fx())
            ok(mid.driftT > 40, `steer-neutral gaps no longer kill a held drift — apex grace bridges them (driftT ${mid.driftT}, charge ${mid.charge})`)
            ok(midFx.sparks > 0, `drift kicks GPU sparks (pool ${midFx.sparks})`)
            await leg(2, {})
            const b = await page.evaluate(() => window.__game.state())
            ok(b.boostT > 0 && b.driftT === 0, `releasing after gapped legs banks a turbo (boostT ${b.boostT}) — pre-grace code banked nothing here`)
        }

        // #478 item 4: GOLD paints camera-aligned streaks; a boosting rival
        // leaves an afterburner trail. Pinned treadmill like the ladder above.
        {
            const t2 = (await import('../src/games/CometDrift/track.js')).TRACK
            const p40 = t2.pts[40]
            await page.evaluate(() => window.__game.release())
            const goldLeg = () => page.evaluate(({ x, y, a }) => {
                const P = window.__cometHDTest.game().karts[0]
                for (let i = 0; i < 6; i++) {
                    P.x = x; P.y = y; P.a = a; P.idx = 40; P.hint = 40; P.v = Math.min(P.v, 7.5)
                    P.charge = Math.max(P.charge, 170); P.spinT = 0; P.offroad = false
                    window.__game.step({ up: true, right: true, a: true }, 1)
                }
            }, { x: p40.x, y: p40.y, a: p40.a })
            await goldLeg()
            const fxG = await page.evaluate(() => window.__cometHDTest.fx())
            ok(fxG.streaks > 0, `GOLD drift paints camera-aligned streak quads (${fxG.streaks} live)`)
            ok(fxG.sparks > 0, 'gold keeps its spark dots — streaks augment, never replace')
            await page.evaluate(() => { const k = window.__cometHDTest.game().karts[1]; k.boostT = 30; k.boostTier = 2; k.v = 6; k.driftT = 0 })
            for (let i = 0; i < 4; i++) await page.evaluate(() => window.__game.step({ up: true }, 1))
            ok((await page.evaluate(() => window.__cometHDTest.fx())).streaks > 0, 'a boosting rival leaves an afterburner trail')
        }

        // #5780: rubber census — pinned gold drift legs carve cells; every
        // carved cell must land in the DataTexture with the law's alpha, and
        // the delta queue must drain to zero after each fold.
        {
            const TR = (await import('../src/games/CometDrift/track.js')).TRACK
            await page.evaluate(() => window.__game.release())
            await page.evaluate(() => {
                const g = window.__cometHDTest.game()
                window.__game.reset(g.seed)
                g.count = 1 // unlock the countdown: the first step flips phase → race
                window.__cometHDTest.foldRubber() // identity heal: fresh Map → cleared texture
            })
            const rc = await page.evaluate(({ legs }) => {
                const t = window.__cometHDTest
                for (const [idx, px, py, pa] of legs) {
                    const K = t.game().karts[0]
                    for (let i = 0; i < 36; i++) {
                        K.x = px; K.y = py; K.a = pa; K.idx = idx; K.hint = idx
                        K.v = Math.max(K.v, 5) // drift gate: v > 4.5
                        K.charge = Math.max(K.charge, 170) // gold tier → d = 4
                        K.spinT = 0; K.offroad = false
                        window.__game.step({ up: true, right: true, a: true }, 1)
                        t.foldRubber()
                    }
                }
                return t.rubberCensus()
            }, { legs: [[40, TR.pts[40].x, TR.pts[40].y, TR.pts[40].a], [80, TR.pts[80].x, TR.pts[80].y, TR.pts[80].a]] })
            ok(rc.cells > 0, `pinned drift legs carve rubber cells (${rc.cells})`)
            ok(rc.mapPainted === rc.cells, `every carved cell reaches the DataTexture (${rc.mapPainted}/${rc.cells})`)
            ok(rc.painted === rc.cells, `the alpha channel holds every carved cell (${rc.painted} painted)`)
            ok(rc.minA >= 41, `the law's floor alpha is present (minA ${rc.minA} >= 41)`)
            ok(rc.maxA >= 98, `gold tier reaches full tread alpha (maxA ${rc.maxA} >= 98)`)
            ok(rc.pending === 0, `the delta queue drains after every fold (${rc.pending})`)
        }

        const p2 = await pixels()
        ok(p2.max - p2.min > 60, 'canvas still renders after a boost (not a dead black frame)')

        // end table round-trip at contract speed: teleport onto the line on
        // the last lap, drive over it, watch the end screen, tap back out.
        const snap = await page.evaluate(() => {
            window.__game.release()
            const s = window.__game.snapshot()
            const P = s.karts[0]
            P.lap = 3; P.cp = 15
            return s
        })
        {
            const t = (await import('../src/games/CometDrift/track.js')).TRACK
            const p = t.pts[t.N - 4]
            snap.karts[0].x = p.x; snap.karts[0].y = p.y; snap.karts[0].a = p.a
            snap.karts[0].idx = t.N - 4; snap.karts[0].hint = t.N - 4; snap.karts[0].v = 8
        }
        await page.evaluate((s) => window.__game.restore(s), snap)
        let doneState = { done: false }
        for (let i = 0; i < 8; i++) {
            await page.evaluate(() => window.__game.step({ up: true }, 60))
            doneState = await page.evaluate(() => window.__game.state())
            if (doneState.done) break
        }
        ok(doneState.done === true, 'crossing the line on the last lap ends the race')
        await page.evaluate(() => window.__game.release())
        await page.waitForTimeout(120)
        ok(await page.evaluate(() => window.__cometHDTest.screen()) === 'end', 'shell switches to the end screen')
        // #11002: the race-clock anchor survives the snapshot/restore cycle —
        // the law itself (finishT − raceStart === Σ lapTimes) is pinned on the
        // Node win race above; this leg fakes lap=3 mid-race, so its splits
        // never chain from GO and the anchor is all it can prove.
        const clockLaw = await page.evaluate(() => {
            const g = window.__cometHDTest.game()
            return { rs: g.raceStart, ft: (g.karts.find((k) => k.name === 'COMET') || g.karts[0]).finishT }
        })
        ok(clockLaw.rs > 0 && clockLaw.ft > 0, `the race-clock anchor rides through restore to the flag (#11002: raceStart ${clockLaw.rs}, finishT ${clockLaw.ft})`)
        await page.waitForTimeout(500)
        await page.keyboard.press('KeyX')
        await page.waitForTimeout(120)
        ok(await page.evaluate(() => window.__cometHDTest.screen()) === 'attract', 'one key (after the guard) restarts from the end table')

        const p3 = await pixels()
        ok(p3.max - p3.min > 60, 'attract still renders live after restart (full cycle survives)')

        // #794: the HD title's ‹ › must be REAL controls — a chevron tap
        // cycles the course without launching, the stick/d-pad cycle too, the
        // centre stays the start zone, and cycling walks all four circuits
        // (#784). The page just restarted from the end table: it sits on attract.
        console.log('  attract course selector (#794 — chevrons are buttons):')
        ok(await page.evaluate(() => window.__cometHDTest.screen()) === 'attract', 'the page sits on attract for the selector checks')
        let S = await page.evaluate(() => window.__cometHDTest.selector())
        ok(!!S && S.hw * 2 >= 48 && S.hh * 2 >= 32, `chevron hit-boxes are thumb-sized (${S ? `${S.hw * 2}x${S.hh * 2}` : 'null'})`)
        const ids = await page.evaluate(() => window.__cometHDTest.courseIds())
        const idxOf = (id) => ids.indexOf(id)
        const cur = () => page.evaluate(() => window.__cometHDTest.course())
        const scr = () => page.evaluate(() => window.__cometHDTest.screen())
        const clickChevron = async (dir) => {
            const G = await page.evaluate(() => window.__cometHDTest.selector())
            const [gx, gy] = dir < 0 ? G.left : G.right
            await page.mouse.click(G.ox + gx * (G.vw / G.w), G.oy + gy * (G.vh / G.h))
            await page.waitForTimeout(120)
        }
        const clickCentre = async () => {
            const G = await page.evaluate(() => window.__cometHDTest.selector())
            await page.mouse.click(G.ox + (G.w / 2) * (G.vw / G.w), G.oy + G.rowY * (G.vh / G.h))
            await page.waitForTimeout(120)
        }
        const c0 = await cur()
        await clickChevron(-1)
        ok(await cur() === ids[(idxOf(c0) - 1 + ids.length) % ids.length] && await scr() === 'attract',
            'a left-chevron click cycles back and does NOT start the race')
        await clickChevron(1)
        ok(await cur() === c0 && await scr() === 'attract', 'a right-chevron click cycles forward and still does not start')
        ok(await page.evaluate(() => { window.__cometHDTest.cycleCourse(1); const s = window.__cometHDTest.selector(); return s.pressFresh === true && s.pressDir === 1 }),
            'a cycled chevron lights its press state (pressable look)')
        await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(120)
        ok(await cur() !== c0 && await scr() === 'attract', 'the d-pad (Arrow keys) cycles the title too')
        const c1 = await cur()
        await page.evaluate(() => window.__cometHDTest.setStick(1))
        await page.waitForTimeout(260)
        const held1 = await page.evaluate(() => { const t = window.__cometHDTest; return { c: t.course(), s: t.screen() } })
        await page.waitForTimeout(450)
        const held2 = await cur()
        ok(held1.s === 'attract' && held1.c === ids[(idxOf(c1) + 1) % ids.length] && held2 === held1.c,
            `one stick flick steps exactly ONE course, a hold does not spin, and nothing launches (${c1} -> ${held1.c})`)
        await page.evaluate(() => window.__cometHDTest.setStick(-1))
        await page.waitForTimeout(260)
        ok(await cur() === c1 && await scr() === 'attract', 'the opposite stick flick steps back without launching')
        await page.evaluate(() => window.__cometHDTest.setStick(0))
        await page.waitForTimeout(120)
        const cWrap = await cur()
        for (let i = 0; i < ids.length; i++) await clickChevron(1)
        ok((await cur()) === cWrap && await scr() === 'attract', `chevron cycling walks every circuit and wraps (${ids.length} circuits — the 4th survives #784)`)
        await clickCentre()
        ok(await scr() === 'race', 'a tap on the name (centre start zone) still launches the race')

        // #8285: the near-camera law live. SANDBANK's run-off is where the
        // scout watched the frame fill with a pit building's back panel — the
        // camera trails 273px behind the kart, so the gate seats the kart BACK
        // at the structure (the hook walks the arc and verifies the camera
        // formula before committing), and the chase camera passes ALONGSIDE
        // the structure's footprint+margin: the law must cull — and the
        // certified autopilot on the line must never.
        await page.evaluate(() => { window.__cometHDTest.setCourse('sandbank'); window.__cometHDTest.game().count = 1 })
        await page.waitForTimeout(600)
        const seat = await page.evaluate(() => window.__cometHDTest.cullSeat())
        ok(!!seat && seat.ok !== false && seat.off <= 530, `the gate seats the kart 273px past the nearest big structure so the camera passes alongside it (${JSON.stringify(seat).slice(0, 260)})`)
        await page.waitForTimeout(2000)
        const esc = await page.evaluate(() => window.__cometHDTest.cullProbe())
        ok(esc.culled >= 1, `the seated camera culls the structure it passes (${esc.culled}/${esc.props} culled, cam ${esc.cam ? esc.cam.join(',') : 'n/a'})`)
        ok(esc.cam && seat.cam && Math.hypot(esc.cam[0] - seat.cam[0], esc.cam[1] - seat.cam[1]) <= 12, `the pinned camera held the seated geometry for 2s (seat cam ${seat.cam ? seat.cam.join(',') : 'n/a'} → probe cam ${esc.cam ? esc.cam.join(',') : 'n/a'})`)
        await page.evaluate(() => { window.__cometHDTest.setPlan(true) })
        await page.waitForTimeout(6000)
        const lineCull = await page.evaluate(() => window.__cometHDTest.cullProbe())
        ok(lineCull.culled === 0, `the certified autopilot holds the line with nothing culled (${lineCull.culled}/${lineCull.props})`)

        // #8535: the named chain readout, live. The autopilot race feeds real
        // link events; the census must see the FIELD pay one during this race,
        // then a forced named pay must read in the sky band — label AND painted
        // pixels on the HUD overlay (the mutant kills the paint, not the state).
        const cens0 = await page.evaluate(() => window.__cometHDTest.linkCensus())
        await page.waitForFunction(`window.__cometHDTest.linkCensus().rivals > ${cens0.rivals}`, null, { timeout: 30000 }).catch(() => {})
        const cens = await page.evaluate(() => window.__cometHDTest.linkCensus())
        ok(cens.rivals > cens0.rivals, `the field pays chains during a live race and the census counts them (${cens.rivals} rival pays after ${cens0.rivals}, ${cens.player} player)`)
        const ro = await page.evaluate(() => {
            const t = window.__cometHDTest
            t.forceLink('REX', 2)
            return t.readout()
        })
        ok(ro.rivalLive && ro.rivalLabel === 'REX LINK x2!', `a rival chain pay reads named in the sky band ("${ro.rivalLabel}")`)
        const roPx = await page.evaluate(() => {
            const t = window.__cometHDTest
            const r = t.readout()
            const W = t.view().w
            let lit = 0
            for (let dx = -44; dx <= 44; dx += 8) {
                const p = t.hudPixel(Math.round(W / 2 + dx), r.rivalBase - 4)
                if (p.a > 0.3 && p.r + p.g + p.b > 240) lit++
            }
            return { lit, base: r.rivalBase }
        })
        ok(roPx.lit >= 2, `the named readout is PAINTED on the HUD overlay at its seated baseline (${roPx.lit} lit samples at y${roPx.base})`)

        // #8542: the camera wall-band law live. The scout's wall-pin spin
        // swung the trailing camera OUTSIDE the terrain ring — the frame kept
        // neither kart nor road for ~1-2 s. Re-seat on #8285's seat (the sand
        // side of the band, lat = wallLatAt - 2, v=0, heading pinned), force
        // the spin, and sample the live eye every frame: through the whole
        // spin the camera must never ride past the 20px skirt outside the
        // wall the sim holds the kart inside. (Without the clamp the camera
        // swings ~104px out and the ring's back panel fills the frame.)
        await page.evaluate(() => { window.__cometHDTest.setCourse('sandbank'); window.__cometHDTest.game().count = 1 })
        // #12953: clear the LEAKED AUTOPILOT before seating. The census
        // section above turns the drive flag on (setPlan(true)) and never
        // turns it off, and st.plan lives in st — which setCourse's
        // Object.assign(g, makeGame(0)) does NOT rebuild — so the flag leaks
        // straight into this gate. With it on the seated COMET is not
        // input-free: the spin's 90 silent ticks end, the else-branch resumes,
        // decide() takes the wheel and drives the kart off the seat (measured
        // lat 298 -> -212), paying drift chains (link -> shake 2+2n) and wall
        // scrapes (bump -> shake 7). Shake is the ONLY writer between the wall
        // clamp and the peak hold, and its jitter is (jit-0.5)*shake*0.55 in
        // CAMERA units while the hold divides by S = 1/60 — up to 16.5*shake
        // world units on top of the clamp's own 20. The contamination is
        // PACE-dependent: a fresh fast page's ~20-tick tail is too short for
        // any event to fire (reads exactly 20.0 at every throttle rate), but a
        // loaded slow page's 110 rAF span hundreds of sim ticks — seconds of
        // autopilot driving, measured 82.8-108.4 held worst with shakePeak
        // 6-8 on EVERY window. A re-seat/retry ALONE cannot fix it: cullSeat
        // does not clear st.plan, so every retried window re-contaminates
        // (measured 0/6 convergence). Clearing the flag makes the seat truly
        // input-free — stationary, v=0, no events — and the held peak reads
        // exactly 20.0 even at 4x throttle.
        await page.evaluate(() => { window.__cometHDTest.setPlan(false) })
        await page.waitForTimeout(600)
        // The quiet-window retry below is the SAFETY NET for the one
        // contamination source an input-free seat can still meet: rival
        // traffic. setCourse builds the full grid (makeGame(0) — player +
        // 6 rivals) and count=1 launches it; kartBump (sim.js, every tick,
        // spin state included) pushes any kart within kartR*2 = 68u, so a
        // rival running wide past the seat can shove the seated kart (2u of
        // margin: seat lat = wallLatAt - 2) past the wall while the spin's
        // else-branch skip hides the clamp — and when the spin ends the clamp
        // fires {e:'bump', who:'COMET'} -> shake 7 -> the same jitter over the
        // 20. shakePeak is the witness (held from cullSeat, set on every tick
        // that applies jitter — catch-up ticks included — and never decayed),
        // so grade the FIRST window that ran quiet and re-seat/retry a shaken
        // one (up to 6; rivals drive off after launch, so retries converge).
        // The shake law has its own gate (shakePeak); this one grades the wall
        // law alone. --mutate-cwall (clamp dead) reads the raw ~104px orbit on
        // ANY window — jitter cannot pull it under 26 — so the mutant stays RED.
        let seat2 = null
        let spinCam = null
        for (let tries = 0; tries < 6; tries++) {
            seat2 = await page.evaluate(() => window.__cometHDTest.cullSeat())
            if (!seat2 || seat2.ok === false) break
            spinCam = await page.evaluate(async () => {
                const T = window.__cometHDTest
                T.forceSpin()
                const cams = []
                const peaks = []
                for (let n = 0; n < 110; n++) {
                    await new Promise((r) => requestAnimationFrame(r))
                    cams.push(T.kartWorld().cam)
                    peaks.push(T.fx().wallPeak)
                }
                return { cams, peaks, shaken: T.fx().shakePeak }
            })
            if (spinCam.shaken === 0) break
        }
        ok(!!seat2 && seat2.ok !== false, `the wall-band gate re-seats the kart on the sand side of the band (${JSON.stringify(seat2).slice(0, 160)})`)
        ok(!!spinCam && spinCam.shaken === 0, `the graded wall-band window ran quiet — no rival event shook the seated kart (shakePeak ${spinCam ? spinCam.shaken : 'n/a'}; a shaken window is re-seated and retried, up to 6)`)
        // the spin must actually SWING the camera: without the swing the skirt
        // reading below passes vacuously (a camera that never leaves the band
        // satisfies "never rides past the skirt" without the law ever being
        // tested). kartWorld().cam is world units — the travel is px (×60).
        // Measured: the seated spin orbits the stationary kart at ~93px/frame;
        // a frozen page or a non-spinning kart reads ~0.
        const cams = spinCam ? spinCam.cams : []
        let moved = 0
        for (let n = 1; n < cams.length; n++) {
            moved = Math.max(moved, Math.hypot((cams[n][0] - cams[n - 1][0]) * 60, (cams[n][2] - cams[n - 1][2]) * 60))
        }
        ok(moved > 5, `the wall-band spin actually swings the camera (${moved.toFixed(0)}px of travel in the worst frame across ${cams.length} samples — a still camera would read 0)`)
        // #12953: the skirt reading is the game's OWN held peak (wallPeak) —
        // the eye's excursion past the skirt measured against the SAME track
        // vertex the clamp associated with it this tick (nCam.i), held from
        // forceSpin. The old node-side re-projection flaked: re-projecting the
        // post-clamp camera through the kart hint lands the fresh nearest one
        // vertex into a narrowing band on this stretch (wallLat 300 -> 294 ->
        // 274 -> 256) and reads 26.3px where the clamp's own law pins at 20.3
        // — the read depended on the sampling phase (M5 Studio 1 hit the
        // narrow vertex and failed; M3 Studio 2 always read 20.3, same tree).
        // The held peak removes the second re-projection entirely: the eye is
        // graded against the association the clamp rebuilt it from, every
        // frame, in-run. Clamped frames read exactly 20 (the rebuild lands the
        // eye at camCap on the vertex's normal); --mutate-cwall (clamp dead)
        // reads the raw ~104px orbit -> RED.
        const worstOut = spinCam ? Math.max(...spinCam.peaks) : 999
        // tolerance 6 over the 20px skirt (26): on a QUIET window the held peak
        // IS the clamp's own quantity — exactly 20 on clamped frames, <= 20 on
        // unclamped ones — and the only post-clamp writer (shake) is excluded
        // by the quiet-window retry above, so 26 is pure headroom, not a fudge
        // factor. The seat gate above is the other half: it passes only if the
        // clamp leaves the 12.7px-out seat pose untouched.
        ok(worstOut <= 26, `through the wall-side spin the eye never leaves the terrain ring by more than the skirt (held worst ${worstOut.toFixed(1)}px outside wallLatAt over ${cams.length} frames — the quiet window's held peak; the clamp's own law pins 20)`)
        // node-side TRACK restore idiom — the gate reads no node-side geometry
        // any more (the held peak is the game's own), but the post-gate state
        // stays what it was for whatever runs next.
        selectCourse('gulch')
    } finally {
        await browser.close()
    }

    // the product default: WebGPU is attempted first (falls back per-device)
    // #542: back-to-back headless Chromes briefly wedge the GPU process and
    // the second boot lands in the legacy refuge; let the first one fully die.
    await new Promise((r) => setTimeout(r, 2000))
    const b2 = await launch()
    try {
        const page2 = await openGame(b2, { url: BASE, viewport: { width: 640, height: 360 }, hook: '__cometHDTest' })
        await page2.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        const backend2 = await page2.evaluate(() => window.__cometHDTest.backend())
        ok(backend2 === 'webgpu' || backend2 === 'webgl2' || backend2 === 'webgl2-legacy', `default boot picks a real backend (got ${backend2})`)
        ok(backend2 === 'webgpu' || backend2 === 'webgl2', 'backend is WebGPU or the advertised WebGL2 fallback')

        // #478 item 1: the earned-bloom chain is live on whichever node backend
        // the product default picked, the radial smear follows boost both ways,
        // and on a pixel-readable backend the bloom demonstrably lights the frame.
        const ch = await page2.evaluate(() => window.__cometHDTest.fxChain())
        ok(ch.mode !== null && ch.pipeline === true, `post chain builds on the node backend (${ch.backend}: ${ch.mode})`)
        await page2.evaluate(() => { const k = window.__cometHDTest.game().karts[0]; k.boostT = 90; k.boostTier = 2 })
        await page2.waitForTimeout(120)
        const rb = await page2.evaluate(() => window.__cometHDTest.fxChain())
        ok(rb.radial > 0.3 && rb.bloom > 0, `gold boost drives the radial smear + keeps bloom gain live (radial ${rb.radial}, bloom ${rb.bloom})`)
        await page2.evaluate(() => { window.__cometHDTest.game().karts[0].boostT = 0 })
        await page2.waitForTimeout(150)
        const rd = await page2.evaluate(() => window.__cometHDTest.fxChain().radial)
        ok(rd === 0, `radial smear decays to zero the moment boost ends (${rd})`)
        // #478 item 6: stars ride the dome and twinkle in the running world.
        const st6a = await page2.evaluate(() => window.__cometHDTest.stars())
        ok(st6a.count >= 48 && st6a.upper === true && st6a.radius > 100, `star field rides the dome (${st6a.count} upper-band stars, r=${st6a.radius})`)
        await page2.waitForTimeout(260)
        const st6b = await page2.evaluate(() => window.__cometHDTest.stars())
        ok(st6a.bright > 0 && st6a.bright <= 1 && st6b.bright > 0 && st6b.bright <= 1, `star brightness stays in range (${st6a.bright} -> ${st6b.bright})`)
        ok(st6a.bright !== st6b.bright, `stars twinkle live in the running world (${st6a.bright} -> ${st6b.bright})`)
        if (backend2 === 'webgl2') {
            // #12920: the default boot's WebGPU canvas answers BLACK to in-page
            // drawImage/getImageData (the 3645 law) — on ANY backend the only
            // pixel-readable surface is the compositor. Capture through CDP and
            // decode the PNG in a throwaway page (the phonecheck pattern: a
            // compositor capture always decodes to 2D).
            // #12920: freeze the world for the pixel witness. The loop latch
            // skips sim AND camera (updateCamera rides the sim branch), so the
            // scene turns pixel-static and the ONLY thing moving between
            // samples is the bloom gain (probe: frozen off samples agree to
            // 0.0-0.7 across cycles, settled 3 == settled 8 pixel-for-pixel;
            // unfrozen the attract orbit swings the frame by ±1500). The deaf
            // event keeps its ears: --mutate-bloom (chain never builds) leaves
            // setBloom reading nothing and the on-frame pixel-identical to the
            // off frames.
            // #12920: the witness metric is FRAME BRIGHTENING, not the
            // thresholded glow-sum. The glow-sum counts only pixels that
            // CROSS luma 150, and in a dark orbit phase most bloom glow lands
            // BELOW it — measured: the glow-sum delta swings ~50x with the
            // attract orbit's phase (+9 dark vs +765 bright, same frozen law),
            // so no absolute threshold survives every phase. Brightening
            // counts EVERY lifted pixel (sum of max(0, on-off) per pixel), and
            // bloom only ever ADDS light — a darkening "bloom" reads at the
            // noise floor too. The two readings are two independent bloom-0
            // captures against one bloom-1.4 capture; BOTH must clear.
            // Observed separation (frozen scenes, this box): deaf pairs read
            // 16-101 — capture residue is scene-phase dependent, and the
            // #12920 proof run's deaf pair was 101/59, where 101 alone would
            // clear a floor of 80 (the gate reddened on the weaker sample
            // only). Alive pairs read 225 (probe) to 492 (gate scenes, dark
            // phase). Floor 150 = the geometric center of the observed band
            // (sqrt(101*225)): 1.5x above the deaf ceiling, 1.5x under the
            // alive floor. The old glow-sum numbers stay in the message.
            const BRIGHT_FLOOR = 150
            await page2.evaluate(() => window.__game.step({ up: false }, 1))
            const grab = async () => {
                const cdp = await page2.context().newCDPSession(page2)
                const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
                await cdp.detach().catch(() => {})
                const p = await b2.newPage()
                await p.goto('about:blank')
                const lum = await p.evaluate(async (u) => {
                    const img = new Image()
                    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = u })
                    const c = document.createElement('canvas'); c.width = 160; c.height = 90
                    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 160, 90)
                    const d = x.getImageData(0, 0, 160, 90).data
                    const out = []
                    for (let i = 0; i < d.length; i += 4) out.push((d[i] + d[i + 1] + d[i + 2]) / 3)
                    return out
                }, `data:image/png;base64,${data}`)
                await p.close()
                return lum
            }
            const brighten = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.max(0, b[i] - a[i]); return s }
            const glow = (a) => a.reduce((s, v) => s + Math.max(0, v - 150), 0)
            // #12920: frame-anchored settle — 3 composited frames per state,
            // not a blind 120 ms. On a machine that cannot keep up the blind
            // wait lands before the new bloom state renders and the sample
            // reads the previous frame (the window-sampling disease).
            await page2.evaluate(() => window.__cometHDTest.setBloom(0))
            await settleFrames(page2)
            const offA = await grab()
            await page2.evaluate(() => window.__cometHDTest.setBloom(1.4))
            await settleFrames(page2)
            const onS = await grab()
            await page2.evaluate(() => window.__cometHDTest.setBloom(0))
            await settleFrames(page2)
            const offB = await grab()
            const bA = brighten(offA, onS)
            const bB = brighten(offB, onS)
            ok(bA >= BRIGHT_FLOOR && bB >= BRIGHT_FLOOR, `bloom demonstrably adds glow to the frame (frame brightening ${bA.toFixed(0)}/${bB.toFixed(0)} >= ${BRIGHT_FLOOR}; glow-sum off ${glow(offA).toFixed(0)}/${glow(offB).toFixed(0)} -> on ${glow(onS).toFixed(0)})`)
            await page2.evaluate(() => window.__cometHDTest.setBloom(0.5))
        }
    } finally {
        await b2.close()
    }

    // #478 item 0: ?renderer=webgl (Jon's pin name) pins the WebGL2 fallback.
    await new Promise((r) => setTimeout(r, 2000))
    const b3 = await launch()
    try {
        const page3 = await openGame(b3, { url: BASE + '?renderer=webgl', viewport: { width: 640, height: 360 }, hook: '__cometHDTest' })
        await page3.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        const backend3 = await page3.evaluate(() => window.__cometHDTest.backend())
        ok(backend3 === 'webgl2' || backend3 === 'webgl2-legacy', `?renderer=webgl pins the WebGL2 fallback (${backend3})`)
    } finally {
        await b3.close()
    }

    // #10580 scout round 14: the off-course sightline law. The disease was a
    // kart stalled in the run-off by the line with the chase frame solid rock —
    // the occluders are the runoff wall/plateau (nothing culls them, README
    // #8542) plus, on the Gulch, the arch slab class; the original #b07050 trace
    // blamed the arch, but the strata material is shared with the walls. The
    // seat is the scout's pose class (kart off-course by the arch, eye behind
    // it) plus the line pose that must NOT pop: on the road the law is gated
    // off the run-off band, so every sight mesh stays visible. Seats are
    // computed off the arch's own probe centres, not a remembered number;
    // rivals are parked far so nothing bumps the seated kart mid-gate.
    // --mutate-sight kills the apply line and the seat half reddens.
    const bSG = await launch()
    try {
        const pageSG = await openGame(bSG, { url: URL, viewport: { width: 640, height: 360 }, hook: '__cometHDTest', wait: 500 })
        await pageSG.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await pageSG.keyboard.press('Space')
        await pageSG.waitForFunction(() => window.__cometHDTest.game().phase === 'race', null, { timeout: 12000 })
        const seat = (mode) => pageSG.evaluate((m) => {
            const t = window.__cometHDTest
            const g = t.game()
            const P = g.karts[0]
            const sights = t.landmarkSight()
            const legL = sights.find((s) => s.name === 'archLegL')
            const legR = sights.find((s) => s.name === 'archLegR')
            if (!legL || !legR || !legL.c || !legR.c) return { err: `arch slab class missing: ${sights.map((s) => s.name).join(',') || 'empty'}` }
            // world (three units) → sim px: world = sim / 60
            const L = { x: legL.c[0] * 60, y: legL.c[2] * 60 }
            const R = { x: legR.c[0] * 60, y: legR.c[2] * 60 }
            const M = { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2 }
            let ix = M.x - L.x
            let iy = M.y - L.y
            const il = Math.hypot(ix, iy) || 1
            ix /= il; iy /= il // inward normal, leg → road centre
            for (const k of g.karts) if (!k.isPlayer) { k.x = P.x + 4000; k.y = P.y + 4000; k.v = 0 }
            if (m === 'slab') {
                // the scout's own band: kart 0.5u (30px) OUTSIDE the left leg
                // (the measured stall lat 219 vs the leg's 189), nose outward
                // into the run-off — the eye settles on the road behind and the
                // segment eye→kart crosses the leg plane mid-way: the witness
                // order, eye → slab (d4) → kart wheel (d6).
                P.x = L.x - ix * 30
                P.y = L.y - iy * 30
                P.a = Math.atan2(-iy, -ix)
            } else {
                // line pose: road centre on the line, travelling along the
                // tangent — the segment passes under the span, wide of the legs
                P.x = M.x
                P.y = M.y
                P.a = Math.atan2(-ix, iy)
            }
            P.v = 0
            P.spinT = 0
            return { err: null }
        }, mode)
        const settle = () => pageSG.waitForTimeout(900)
        const read = () => pageSG.evaluate(() => {
            const t = window.__cometHDTest
            // rayAt does not skip hidden meshes (#10447's vis flag is the
            // witness), so the slab read answers only the VISIBLE chain.
            return { sights: t.landmarkSight(), ray: t.rayAt(0, 0).map((h) => ({ chain: h.chain, vis: h.vis })), ndc: t.kartNdc() }
        })
        const slabSeat = await seat('slab')
        ok(!slabSeat.err, `the seat reads the arch slab class off the probe (${slabSeat.err || 'ok'})`)
        await settle()
        const slab = await read()
        const hidden = slab.sights.filter((s) => !s.vis)
        ok(hidden.length > 0, `the off-course seat culls an occluder standing between eye and kart (${hidden.map((s) => s.name).join(',') || 'none hidden'})`)
        ok(Math.abs(slab.ndc.x) < 1 && Math.abs(slab.ndc.y) < 1,
            `the kart stays in frame at the off-course seat (ndc ${slab.ndc.x},${slab.ndc.y})`)
        const lineSeat = await seat('line')
        ok(!lineSeat.err, `the line seat reads the same slab class (${lineSeat.err || 'ok'})`)
        await settle()
        const line = await read()
        ok(line.sights.every((s) => s.vis), `the line pose pops nothing — every arch slab stays visible on the road at the line (${line.sights.filter((s) => !s.vis).map((s) => s.name).join(',') || 'all visible'})`)
    } finally {
        await bSG.close()
    }

    // #10604 scout round 15: the sandbank burial — two holes, three gates.
    // Measured across the scout's whole run-off (169 samples on seed 42):
    // every slab cull is the SEGMENT crossing the ribbon when the eye sits
    // outside the wall line and the kart inside it; the frame-coverage fan
    // never decides one on this field — it is the close-range net for the
    // poses the segment cannot see. So the cullSeat gate witnesses the
    // segment (the pre-#10604 build WAS this mutant: the wall/plateau ribbons
    // rode with no law), the stall gate names the rides-guard invariant (the
    // surface the kart stands on is never culled, or the kart floats over a
    // hole), and the escape gate witnesses the eye-column half of the gate:
    // a kart driving back out of the gutter lets its own lat fall under the
    // clamp while the trail eye is still pinned at the wall skirt — pre-fix
    // that frame was one slab of rock at 60 km/h. --mutate-seg empties the
    // cull gates' culled sets; --mutate-eye turns the law off at the escape
    // seat; --mutate-sight kills the apply line. The fan carries no mutant:
    // it decides nothing on this field, so there is nothing for one to redden.
    const bSB = await launch()
    try {
        const pageSB = await openGame(bSB, { url: URL + '&seed=42', viewport: { width: 640, height: 360 }, hook: '__cometHDTest', wait: 500 })
        await pageSB.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        for (let i = 0; i < 4; i++) {
            if ((await pageSB.evaluate(() => window.__cometHDTest.course())) === 'sandbank') break
            await pageSB.keyboard.press('ArrowRight')
            await pageSB.waitForTimeout(200)
        }
        await pageSB.keyboard.press('Space')
        await pageSB.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 12000 })
        await pageSB.waitForFunction(() => window.__cometHDTest.probe().phase !== 'count', null, { timeout: 12000 })
        // the line pose: on the grid both lat columns sit under the clamp, so
        // the law is gated off and every sight slab stays visible — the fix
        // never pops on the road.
        const lineSights = await pageSB.evaluate(() => window.__cometHDTest.landmarkSight())
        ok(lineSights.length >= 4 && lineSights.every((s) => s.vis),
            `the line pose pops nothing — all ${lineSights.length} sight slabs stay visible on the road (${lineSights.filter((s) => !s.vis).map((s) => s.name).join(',') || 'all visible'})`)
        // the burial seat: the run-off stall beside the grandstand
        const sbSeat = await pageSB.evaluate(() => window.__cometHDTest.cullSeat())
        ok(sbSeat && sbSeat.ok, `the sandbank run-off seat solves (${sbSeat && sbSeat.ok ? `${sbSeat.id} side ${sbSeat.side}` : JSON.stringify(sbSeat)})`)
        await pageSB.waitForTimeout(900)
        const sb = await pageSB.evaluate(() => {
            const t = window.__cometHDTest
            const rays = [[0, 0], [-0.55, 0.35], [0.55, 0.35], [-0.55, -0.35], [0.55, -0.35]]
            const SIGHT = /^(wall|plateau)[LR]$/
            return {
                sights: t.landmarkSight(), ndc: t.kartNdc(),
                near: rays.flatMap(([x, y]) => t.rayAt(x, y))
                    .filter((h) => h.vis && h.dist < 6 && SIGHT.test(h.chain.split('/').pop())),
            }
        })
        const sbCulled = sb.sights.filter((s) => !s.vis)
        ok(sbCulled.length > 0, `the seated run-off stall culls its occluders (${sbCulled.map((s) => s.name).join(',') || 'none hidden'})`)
        ok(Math.abs(sb.ndc.x) < 1 && Math.abs(sb.ndc.y) < 1, `the kart stays in frame at the burial seat (ndc ${sb.ndc.x},${sb.ndc.y})`)
        ok(sb.near.length === 0, `no sight slab sits point-blank in frame at the burial seat (${sb.near.map((h) => `${h.chain.split('/').pop()}@${h.dist}`).join(',') || 'frame clear'})`)
        // the stall seat: the scout's own run-off stall pose — the law runs on
        // the KART column, and the surface the kart rides survives it.
        const stallSeat = await pageSB.evaluate(() => window.__cometHDTest.sightSeat('stall'))
        ok(stallSeat && stallSeat.ok, `the stall seat solves (${stallSeat && stallSeat.ok ? `track i${stallSeat.i}, surf ${stallSeat.surf}` : JSON.stringify(stallSeat)})`)
        await pageSB.waitForTimeout(500)
        const stall = await pageSB.evaluate(() => {
            const t = window.__cometHDTest
            return { dg: t.sightDiag(), ndc: t.kartNdc() }
        })
        ok(stall.dg.on && stall.dg.offSight,
            `the law runs at the seated stall — the kart column is past the clamp (kartLat ${stall.dg.kartLat} vs ${stall.dg.clampPx})`)
        // #13431: rides is surface contact now, so at the stall seat the
        // kart's sand floor is not a cull-list mesh and no slab reads
        // rides:true there. The invariant is unchanged — the surface the
        // kart rides survives the law — and the witness is the floor's own
        // name: the contact ray must find it, and it (and any riding slab)
        // must be visible.
        const stallRides = stall.dg.meshes.filter((m) => m.rides)
        const stallFloor = stall.dg.meshes.find((m) => m.name === stall.dg.surface)
        ok(!!stall.dg.surface && (!stallFloor || stallFloor.vis) && stallRides.every((m) => m.vis),
            `the surface the kart rides is never culled at the stall (floor ${stall.dg.surface || 'NONE FOUND'}, riders ${stallRides.map((m) => m.name).join(',') || 'none'} — all visible)`)
        ok(Math.abs(stall.ndc.x) < 1 && Math.abs(stall.ndc.y) < 1,
            `the kart stays in frame at the stall seat (ndc ${stall.ndc.x},${stall.ndc.y})`)
        // the escape seat: the kart driving back out — its own lat under the
        // clamp, the trail eye still at the wall skirt. The law must stay on
        // on the EYE column alone and cull the slab the eye sits against.
        const escSeat = await pageSB.evaluate(() => window.__cometHDTest.sightSeat('escape'))
        ok(escSeat && escSeat.ok, `the escape seat solves (${escSeat && escSeat.ok ? `track i${escSeat.i}, surf ${escSeat.surf}` : JSON.stringify(escSeat)})`)
        await pageSB.waitForTimeout(500)
        const esc = await pageSB.evaluate(() => window.__cometHDTest.sightDiag())
        ok(esc.on && esc.offSight && esc.kartLat <= esc.clampPx && esc.eyeLat > esc.clampPx,
            `the law runs at the escape seat on the eye column alone (kartLat ${esc.kartLat} on-course, eyeLat ${esc.eyeLat} past the clamp ${esc.clampPx})`)
        const escCulled = esc.meshes.filter((m) => !m.vis && /^(wall|plateau)[LR]$/.test(m.name))
        ok(escCulled.length > 0,
            `the seated escape culls the slab the eye sits against (${escCulled.map((m) => `${m.name}${m.seg ? '(seg)' : m.fan ? '(fan)' : '(?)'}`).join(',') || 'none hidden'})`)
    } finally {
        await bSB.close()
    }

    // #8047: the title rides a clean demo race — the four instrument rects are
    // contract geometry (t.hud()), so the gate samples exactly where the POS /
    // speed / LAP / minimap panels ride: a point just inside each rect's top
    // edge (above the attract band, whose top sits under the LAP pill + the
    // watch hint). On attract all four must read TRANSPARENT — the demo's own
    // state (0 KM/H, a ticking LAP clock, POS 7th) never paints over the menu;
    // the moment the race starts the same four points must read PAINTED (the
    // fix never kills the race HUD — the non-vacuous half).
    const bAH = await launch()
    try {
        const pageAH = await openGame(bAH, { url: URL, viewport: { width: 840, height: 420 }, hook: '__cometHDTest', wait: 500 })
        await pageAH.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        const sampleAH = () => pageAH.evaluate(() => {
            const t = window.__cometHDTest
            const H = t.hud()
            const pt = (r) => t.hudPixel(r.x + r.w / 2, r.y + Math.min(6, r.h * 0.15))
            return { screen: t.screen(), pos: pt(H.pos), speed: pt(H.speed), lap: pt(H.lap), mini: pt(H.mini) }
        })
        await pageAH.waitForTimeout(400)
        const attractPx = await sampleAH()
        ok(attractPx.screen === 'attract', `the #8047 page sits on attract (${attractPx.screen})`)
        const paintedOnAttract = ['pos', 'speed', 'lap', 'mini'].filter((k) => attractPx[k].a !== 0)
        ok(paintedOnAttract.length === 0,
            `no instrument panel paints over the attract — all four contract rects read transparent at their samples${paintedOnAttract.length ? ` (painted: ${paintedOnAttract.join('+')})` : ''}`)
        await pageAH.keyboard.press('Space')
        await pageAH.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await pageAH.waitForTimeout(600)
        const racePx = await sampleAH()
        const paintedOnRace = ['pos', 'speed', 'lap', 'mini'].filter((k) => racePx[k].a > 0)
        ok(paintedOnRace.length === 4, `the race HUD is alive — the same four points read painted once the race starts (${paintedOnRace.join('+') || 'none'})`)
    } finally {
        await bAH.close()
    }

    // #8059: the race must NAME its course — the course-name row rides under
    // the LAP plate on every HUD frame. The gate samples exactly where the row
    // draws: baseline TOP + 39u at fu(7) = bold 12px (840x420 -> u = 1.75),
    // GULCH ≈ 36px wide centered on the plate, so an 11-point strip across the
    // mid-glyph band (lap.y + 34.5u, ~4px above the baseline) must read
    // painted at 3+ points once the race runs — countdown, mid-race and late
    // (the row rides `if (racing)`-free, so all three frames carry it). On
    // attract the strip is NOT transparent — the menu's own full-width band
    // (rgba(8,10,22,0.55)) and title glow paint it — so the attract half
    // checks the COLOR signature instead: the row's ink is #78a0c0
    // (120,160,192), and nothing the menu draws can land in that window
    // (band r=8; title gradient b>=240 always; glow r=32; name r=255). The
    // --mutate-coursehud run kills the fillText and reddens this gate: proof
    // the samples answer to the row, not to whatever else lives up there.
    await new Promise((r) => setTimeout(r, 1500))
    const bCR = await launch()
    try {
        const pageCR = await openGame(bCR, { url: URL, viewport: { width: 840, height: 420 }, hook: '__cometHDTest', wait: 500 })
        await pageCR.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        const sampleCR = () => pageCR.evaluate(() => {
            const t = window.__cometHDTest
            const H = t.hud()
            const u = H.lap.w / 92
            const cx = H.lap.x + H.lap.w / 2
            const y = H.lap.y + 34.5 * u
            return {
                screen: t.screen(), course: t.course(), tick: t.probe().tick,
                pts: [-8.5, -6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6, 8.5].map((dx) => t.hudPixel(cx + dx * u, y)),
            }
        })
        await pageCR.waitForTimeout(400)
        const crAttract = await sampleCR()
        ok(crAttract.screen === 'attract', `the #8059 page sits on attract (${crAttract.screen})`)
        const crAttractInk = crAttract.pts.filter((p) => p.r >= 95 && p.r <= 150 && p.g >= 130 && p.g <= 190 && p.b >= 160 && p.b <= 220).length
        ok(crAttractInk === 0, `no course-row ink paints over the attract — 0/11 samples carry the #78a0c0 signature (${crAttractInk} hits)`)
        await pageCR.keyboard.press('Space')
        await pageCR.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        const crCourse = await pageCR.evaluate(() => window.__cometHDTest.course())
        ok(crCourse === 'gulch', `the default course is GULCH (${crCourse}) — the row under test names it`)
        for (const tp of [120, 1500, 3300]) {
            await pageCR.waitForFunction((n) => window.__cometHDTest.probe().tick >= n, tp, { timeout: 120000 })
            const px = await sampleCR()
            const ink = px.pts.filter((p) => p.a > 0).length
            ok(ink >= 3, `the course row paints at tick ${tp} — ${ink}/11 samples across the GULCH row read painted`)
        }
    } finally {
        await bCR.close()
    }

    // #478 item 8: a portrait phone (390x844) must draw a readable cluster that
    // stays clear of the #437 corner chrome. Chrome rects come from the DOM,
    // panel rects from the shell's own layout — both in CSS px over one canvas.
    await new Promise((r) => setTimeout(r, 1500))
    const b4 = await launch()
    try {
        const page4 = await openGame(b4, { url: URL, viewport: { width: 390, height: 844 }, hook: '__cometHDTest', wait: 500 })
        await page4.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await page4.keyboard.press('Space')
        await page4.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        const m = await page4.evaluate(() => {
            const hud = window.__cometHDTest.hud()
            const rect = (sel) => {
                const el = document.querySelector(sel)
                if (!el) return null
                const r = el.getBoundingClientRect()
                return { x: r.left, y: r.top, w: r.width, h: r.height, bottom: r.bottom, right: r.right }
            }
            return { hud, arcade: rect('[data-nav="arcade"]'), pause: rect('[data-nav="pause"]'), feedback: rect('[data-feedback="open"]'), watch: rect('[data-watch-toggle="1"]') }
        })
        const { hud, arcade, pause, feedback, watch } = m
        const leftStack = Math.max(arcade.bottom, feedback ? feedback.bottom : 0)
        ok(hud.u >= 1.1, `portrait 390x844 draws a thumb-readable cluster (u=${hud.u.toFixed(2)})`)
        ok(hud.pos.y >= leftStack && hud.speed.y >= leftStack, `POS/speed dock below the WHOLE left stack (arcade ${arcade.bottom.toFixed(0)}px, feedback ${feedback ? feedback.bottom.toFixed(0) : 'n/a'}px vs rows ${hud.pos.y.toFixed(0)}/${hud.speed.y.toFixed(0)})`)
        ok(hud.mini.y >= pause.bottom && hud.lap.y >= pause.bottom && hud.pos.y >= leftStack, `every panel starts below the chrome row (buttons bottom ${pause.bottom.toFixed(0)}px vs rows ${hud.mini.y.toFixed(0)}/${hud.pos.y.toFixed(0)})`)
        // #7910: the WATCH pill is docked chrome the #478 gates never measured
        // — in portrait it used to cover the map's top half for the whole race.
        ok(watch && hud.mini.y >= watch.bottom + 8, `the minimap clears the WATCH pill in portrait (pill bottom ${watch ? watch.bottom.toFixed(0) : 'n/a'}px + 8px gap vs map top ${hud.mini.y.toFixed(0)}px)`)
        ok(hud.lap.x >= hud.pos.x + hud.pos.w && hud.lap.x + hud.lap.w <= hud.mini.x, 'LAP / POS / minimap do not overlap each other at portrait scale')
        ok(hud.mini.x + hud.mini.w <= hud.W && hud.mini.y + hud.mini.h <= hud.H && hud.pos.y + hud.pos.h <= hud.H, 'every panel stays inside the viewport')
        ok(hud.pos.w >= 40 && hud.lap.h >= 26, `panels themselves grew with the scale (POS ${hud.pos.w.toFixed(0)}x${hud.pos.h.toFixed(0)}, LAP h ${hud.lap.h})`)
    } finally {
        await b4.close()
    }

    // #4397 (QA art pass): the canvas play HUD must dock below the #437 corner
    // chrome on DESKTOP too — the phone section only measured ARCADE's bottom
    // (~38px), which is exactly the hole that let the POS panel write over the
    // FEEDBACK pill (bottom ~70px) at 1280x720. Measure the live pills from the
    // DOM and the live panel geometry from the shell's own layout.
    await new Promise((r) => setTimeout(r, 1500))
    const b6 = await launch()
    try {
        const page6 = await openGame(b6, { url: URL, viewport: { width: 1280, height: 720 }, hook: '__cometHDTest', wait: 500 })
        await page6.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await page6.keyboard.press('Space')
        await page6.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        const m = await page6.evaluate(() => {
            const hud = window.__cometHDTest.hud()
            const rect = (sel) => {
                const el = document.querySelector(sel)
                if (!el) return null
                const r = el.getBoundingClientRect()
                return { x: r.left, y: r.top, w: r.width, h: r.height, bottom: r.bottom, right: r.right }
            }
            return { hud, attract: window.__cometHDTest.attract(), arcade: rect('[data-nav="arcade"]'), pause: rect('[data-nav="pause"]'), feedback: rect('[data-feedback="open"]'), watch: rect('[data-watch-toggle="1"]') }
        })
        const { hud, attract, arcade, pause, feedback, watch } = m
        const leftStack = Math.max(arcade.bottom, feedback ? feedback.bottom : 0)
        const rightStack = pause.bottom
        ok(hud.pos.y >= leftStack && hud.speed.y >= leftStack, `POS/speed dock below the whole left stack (arcade ${arcade.bottom.toFixed(0)}px, feedback ${feedback ? feedback.bottom.toFixed(0) : 'n/a'}px vs rows ${hud.pos.y.toFixed(0)}/${hud.speed.y.toFixed(0)})`)
        ok(hud.lap.y >= Math.max(leftStack, rightStack), `LAP docks below both stacks (left ${leftStack.toFixed(0)}px / right ${rightStack.toFixed(0)}px vs row ${hud.lap.y.toFixed(0)})`)
        ok(hud.mini.y >= rightStack && hud.mini.y >= leftStack, `minimap docks below both stacks (left ${leftStack.toFixed(0)}px / right ${rightStack.toFixed(0)}px vs row ${hud.mini.y.toFixed(0)})`)
        // #7910: desktop too — the pill docked at 4.75rem sat on the map's top
        // arc on every race frame; the map now docks below the pill's band.
        ok(watch && hud.mini.y >= watch.bottom + 8, `the minimap clears the WATCH pill on desktop (pill bottom ${watch ? watch.bottom.toFixed(0) : 'n/a'}px + 8px gap vs map top ${hud.mini.y.toFixed(0)}px)`)
        ok(attract.band[0] >= leftStack, `the attract band starts below the left stack (band ${attract.band[0].toFixed(0)} vs ${leftStack.toFixed(0)})`)
        ok(hud.u >= 1.5, `desktop draws a coarse readable cluster (u=${hud.u.toFixed(2)})`)
    } finally {
        await b6.close()
    }

    // #11480 (scout round 21's gap): the WATCH toast announces, then gets out
    // of the way. Its shared default dock (top 8rem, centered) sat exactly on
    // the course-name row (39u baseline) and the BEST row (48u) for the whole
    // 3500ms hold, so a player who seated the watcher lost the one line of HUD
    // naming the circuit — every watch seat, both viewports. The game now seats
    // the toast below the contract minimap rect (#7910 right-column chain).
    // Player-faithful seat: bare Y on the attract starts the run AND seats the
    // prover (#9186 law) — the toast mounts on padOn && watching. Rect law:
    // the toast's DOM rect and the two row bands — derived from the SAME
    // contract geometry hud() publishes (#7910 one-geometry law: course row
    // fu(7) around 39u → band 32..42u; BEST row fu(8) around 48u → band
    // 42..51u; both centered over the 92u lap plate's span, generous for the
    // glyphs) — must not intersect at any sample inside the hold. Sampled
    // early, mid and late in the 3500ms hold: the row reads through the whole
    // window. On-screen guard: a toast parked off-screen would clear the rows
    // vacuously, so the leg also demands the band actually rides the viewport.
    await new Promise((r) => setTimeout(r, 1500))
    const bToast = await launch()
    try {
        for (const vp of [
            { width: 1280, height: 720, name: 'desktop 1280x720' },
            { width: 390, height: 844, name: 'phone 390x844' },
        ]) {
            const pageT = await openGame(bToast, { url: URL, viewport: { width: vp.width, height: vp.height }, hook: '__cometHDTest', wait: 500 })
            await pageT.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
            await pageT.waitForTimeout(300)
            await pageT.keyboard.press('KeyY')
            await pageT.waitForFunction(() => window.__cometHDTest.screen() === 'race' && window.__cometHDTest.watching() === true, null, { timeout: 15000 })
            await pageT.waitForFunction(() => {
                const el = [...document.querySelectorAll('div')].find((d) => d.childElementCount === 0 && d.textContent.includes('WATCHING') && d.textContent.includes('PROVEN ROUTE'))
                return !!el
            }, null, { timeout: 5000 })
            const sample = () => pageT.evaluate(() => {
                const el = [...document.querySelectorAll('div')].find((d) => d.childElementCount === 0 && d.textContent.includes('WATCHING') && d.textContent.includes('PROVEN ROUTE'))
                const hud = window.__cometHDTest.hud()
                const band = (a, b) => ({ x: hud.lap.x, y: hud.top + a * hud.u, w: hud.lap.w, bottom: hud.top + b * hud.u })
                if (!el) return { toast: null, course: band(32, 42), best: band(42, 51) }
                const r = el.getBoundingClientRect()
                return { toast: { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, course: band(32, 42), best: band(42, 51) }
            })
            const hits = (t, band) => !!t && t.left < band.x + band.w && t.right > band.x && t.top < band.bottom && t.bottom > band.y
            for (const [i, wait] of [[1, 0], [2, 1500], [3, 1400]]) {
                if (wait) await pageT.waitForTimeout(wait)
                const s = await sample()
                const t = s.toast
                ok(!!t, `${vp.name} sample ${i}: the WATCH toast is mounted on the Y seat (the shared text contract)`)
                ok(!!t && t.top < vp.height && t.bottom > 0 && t.left < vp.width && t.right > 0,
                    `${vp.name} sample ${i}: the toast rides the viewport — not parked off-screen where the rows would clear vacuously${t ? ` (y ${t.top.toFixed(0)}..${t.bottom.toFixed(0)})` : ''}`)
                ok(!hits(t, s.course),
                    `${vp.name} sample ${i}: the toast rect clears the course-name row (39u band ${s.course.y.toFixed(0)}..${s.course.bottom.toFixed(0)}px)${t ? ` — toast y ${t.top.toFixed(0)}..${t.bottom.toFixed(0)}, x ${t.left.toFixed(0)}..${t.right.toFixed(0)}` : ''}`)
                ok(!hits(t, s.best),
                    `${vp.name} sample ${i}: the toast rect clears the BEST row (48u band ${s.best.y.toFixed(0)}..${s.best.bottom.toFixed(0)}px)`)
            }
            await pageT.close()
        }
    } finally {
        await bToast.close()
    }

    // #7894: the player's race feedback actually fires. The best-lap ledger
    // must bank a lap from a real race — its gate listened for 'PLAYER' while
    // the sim names the player 'COMET', so BEST sat at "--" through every
    // real race (the attract board was dead code). #13191: the seat no longer
    // banks a lap, so this leg cannot ride setPlan any more — it drives the
    // certified brain through the game's OWN key path instead (dispatched
    // keydowns on the kd listener: the VirtualControls law), with st.plan
    // false throughout — a hand-driven race, which is what the ledger must
    // bank. The pre-#7894 'PLAYER' gate still never fires on it.
    await new Promise((r) => setTimeout(r, 1500))
    const b7 = await launch()
    try {
        const page7 = await openGame(b7, { url: URL, viewport: { width: 840, height: 420 }, hook: '__cometHDTest', wait: 500 })
        await page7.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await page7.keyboard.press('KeyX')
        await page7.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await page7.evaluate(() => { window.__cometHDTest.game().count = 1 })
        await page7.evaluate(() => {
            const CODES = { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', drift: 'Space' }
            const held = {}
            window.__drivePump = true
            const tick = () => {
                if (!window.__drivePump) return
                const inp = window.__cometHDTest.decide()
                for (const k of Object.keys(CODES)) {
                    const on = !!inp[k]
                    if (on === held[k]) continue
                    held[k] = on
                    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: CODES[k] }))
                }
                requestAnimationFrame(tick)
            }
            requestAnimationFrame(tick)
        })
        const bested = await page7.waitForFunction(() => window.__cometHDTest.best() > 0, null, { timeout: 150000 }).then(() => true, () => false)
        const best = await page7.evaluate(() => window.__cometHDTest.best())
        await page7.evaluate(() => {
            window.__drivePump = false
            for (const code of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']) window.dispatchEvent(new KeyboardEvent('keyup', { code }))
        })
        ok(bested, `the hand-driven first lap banks into the best-lap ledger (best=${best} ticks; the brain leaves the page as real keydowns — pre-#7894 this stayed 0, the gate listened for 'PLAYER')`)
    } finally {
        await b7.close()
    }

    // #10895: the tier-climb voice fires on the live race's own tier events —
    // the census counts the handler's fires, the log counts the sim's climbs;
    // in a real seated race they must agree. Pre-#10895 the handler did not
    // exist, so the census stayed 0 while the log climbed (the mutant run).
    await new Promise((r) => setTimeout(r, 1500))
    const bTier = await launch()
    try {
        const pageTier = await openGame(bTier, { url: URL, viewport: { width: 840, height: 420 }, hook: '__cometHDTest', wait: 500 })
        await pageTier.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await pageTier.keyboard.press('KeyX')
        await pageTier.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await pageTier.evaluate(() => { window.__cometHDTest.game().count = 1 })
        await pageTier.evaluate(() => window.__cometHDTest.setPlan(true))
        const pre = await pageTier.evaluate(() => (window.__cometHDLog || []).filter((e) => e.e === 'tier' && e.who === 'COMET').length)
        const voiced = await pageTier.waitForFunction(() => window.__cometHDTest.tierVoices() > 0, null, { timeout: 60000 }).then(() => true).catch(() => false)
        const rep = await pageTier.evaluate(() => ({
            voices: window.__cometHDTest.tierVoices(),
            tiers: (window.__cometHDLog || []).filter((e) => e.e === 'tier' && e.who === 'COMET').length,
        }))
        ok(voiced && rep.tiers > pre && rep.voices === rep.tiers - pre,
            `every tier crossing of the seated race rings the twin's voice (log +${rep.tiers - pre}, voices ${rep.voices}; pre-#10895 voices stayed 0)`)
    } finally {
        await bTier.close()
    }

    // #7894: the bump thud must really shake the screen. The kart is placed
    // just past the escape law's wall at point 40; the live loop's own surface
    // resolver clamps it and fires the bump — the gate listened for 'PLAYER',
    // so every scrape was silent. (#12920: the sample grades the peak-hold —
    // the live decay outruns the poll at low fps; see the note at the gate.)
    await new Promise((r) => setTimeout(r, 1500))
    const b8 = await launch()
    try {
        const page8 = await openGame(b8, { url: URL, viewport: { width: 840, height: 420 }, hook: '__cometHDTest', wait: 500 })
        await page8.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await page8.keyboard.press('KeyX')
        await page8.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await page8.evaluate(() => { window.__cometHDTest.game().count = 1 })
        const { TRACK: T8, wallLatAt: wLat8 } = await import('../src/games/CometDrift/track.js')
        const p8 = T8.pts[40]
        const off8 = wLat8(40, 1) + 30
        await page8.evaluate(({ x, y, a }) => {
            const P = window.__cometHDTest.game().karts[0]
            P.x = x; P.y = y; P.a = a; P.idx = 40; P.hint = 40; P.v = 6; P.bumpCd = 0
            P.spinT = 0; P.driftT = 0; P.charge = -1; P.boostT = 0; P.offroad = false
        }, { x: p8.x + Math.cos(p8.a + Math.PI / 2) * off8, y: p8.y + Math.sin(p8.a + Math.PI / 2) * off8, a: p8.a + Math.PI / 2 })
        // #12920: grade the #12885 peak-hold (fx().shakePeak), not the live
        // decay. At 6.5 fps one rAF frame advances ~9 catch-up ticks and the
        // 0.86/tick decay drops the bump's 7 to ~1.8 INSIDE the frame that
        // fired it — the per-frame poll never catches a peak it cannot outrun
        // (measured across three runs on one M5: live reads 5.2 / 6 / 0 — the
        // 0 is the catch-up batch, not a silent scrape). The hold belongs to
        // THIS scrape: every camera-shake source >= 5 is player-only (COMET
        // boost <= 8, link <= 12, spin 16, bump 7 — rival events are distant
        // audio), and the player sits idle on the grid until this gate's own
        // placement, so no attract leftover can raise the peak. The threshold
        // is untouched (>= 5): a scrape that never fires holds 0 and reddens.
        const shook = await page8.waitForFunction(() => window.__cometHDTest.fx().shakePeak >= 5, null, { timeout: 15000 }).then(() => true, () => false)
        const shakeNow = await page8.evaluate(() => window.__cometHDTest.fx().shakePeak)
        ok(shook, `scraping the cliff wall shakes the screen (held peak ${shakeNow}; pre-#7894 the bump gate never fired — scrapes were silent)`)
    } finally {
        await b8.close()
    }

    // #7927: the lesson is PAINTED, not just fired. Seat the player in the
    // sand band with a held sub-tier drift released (the law's own dump —
    // driftT 30, charge 10 < 50, exactly what the sim checks), then one
    // in-page sampler rides the WHOLE clock: {t, drawn} per frame until it
    // ends, amber pixel samples taken once during the solid phase at the
    // contract rect's own baseline (zigLesson().rect — #7910's one-geometry
    // law). Desktop first: solid through 180, 8-tick blink through the last
    // 60, retired at 0, band clear of every column.
    await new Promise((r) => setTimeout(r, 1500))
    const b9 = await launch()
    try {
        const page9 = await openGame(b9, { url: URL, viewport: { width: 1280, height: 720 }, hook: '__cometHDTest', wait: 500 })
        await page9.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await page9.keyboard.press('KeyX')
        await page9.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await page9.evaluate(() => { window.__cometHDTest.game().count = 1 })
        const { TRACK: T9, wallLatAt: wLat9 } = await import('../src/games/CometDrift/track.js')
        const p9 = T9.pts[40]
        const lat9 = T9.ROAD_R + (wLat9(40, 1) - T9.ROAD_R) * 0.6
        await page9.evaluate(({ x, y, a }) => {
            const P = window.__cometHDTest.game().karts[0]
            P.x = x; P.y = y; P.a = a; P.idx = 40; P.hint = 40; P.v = 5.2
            P.spinT = 0; P.driftT = 30; P.charge = 10; P.boostT = 0; P.offroad = false
        }, { x: p9.x + Math.cos(p9.a + Math.PI / 2) * lat9, y: p9.y + Math.sin(p9.a + Math.PI / 2) * lat9, a: p9.a })
        const fired9 = await page9.waitForFunction(() => window.__cometHDTest.game().zigHintT > 0, null, { timeout: 8000 }).then(() => true, () => false)
        ok(fired9, 'the seated sub-tier off-road dump fires the law in the live race (desktop)')
        const run9 = await page9.evaluate(() => new Promise((res) => {
            const t = window.__cometHDTest
            const out = []
            let px = null
            let n = 0
            const s = () => {
                const z = t.zigLesson()
                out.push({ t: z.t, d: z.drawn })
                if (!px && z.drawn && z.t > 60) {
                    const R = z.rect
                    const hits = []
                    for (const dy of [-2, -5]) for (let i = 0; i < 12; i++) {
                        const c = t.hudPixel(Math.round(R.x + R.w * (0.12 + i * 0.069)), R.base + dy)
                        hits.push(c.r > 200 && c.g > 110 && c.g < 215 && c.b < 125 && c.r - c.b > 90)
                    }
                    px = { hits: hits.filter(Boolean).length, n: hits.length }
                }
                if (z.t > 0 && n < 400) { n++; requestAnimationFrame(s) } else res({ out, px })
            }
            requestAnimationFrame(s)
        }))
        const solid9 = run9.out.filter((s) => s.t > 60)
        const blink9 = run9.out.filter((s) => s.t > 0 && s.t <= 60)
        const end9 = run9.out[run9.out.length - 1]
        ok(solid9.length >= 15 && solid9.every((s) => s.d), `the lesson holds solid through the law's first 180 ticks (${solid9.length} frames sampled, all drawn)`)
        ok(blink9.length > 0 && blink9.some((s) => s.d) && blink9.some((s) => !s.d), `the last second blinks on the law's 8-tick cadence (${blink9.length} frames, both states seen)`)
        ok(end9.t === 0 && !end9.d, 'the lesson retires when the 240-tick clock runs out')
        ok(!!run9.px && run9.px.hits >= 4, `the panel wears amber words at the contract rect (${run9.px ? `${run9.px.hits}/${run9.px.n}` : 'n/a'} samples; pre-#7927 nothing drew here)`)
        const clr9 = await page9.evaluate(() => {
            const h = window.__cometHDTest.hud()
            const z = h.zig
            return { left: z.x - (h.speed.x + h.speed.w), right: h.mini.x - (z.x + z.w), below: z.y - (h.lap.y + h.lap.h), link: z.y - (h.top + 47 * h.u) }
        })
        ok(clr9.left >= 0 && clr9.right >= 0 && clr9.below >= 0 && clr9.link >= 0, `the lesson band clears every column on desktop (left ${clr9.left.toFixed(0)}px, right ${clr9.right.toFixed(0)}px, under the LAP plate ${clr9.below.toFixed(0)}px, under the LINK row ${clr9.link.toFixed(0)}px)`)
    } finally {
        await b9.close()
    }

    // #7927: the phone corridor is the tightest fit — the fit scale must
    // hold the panel between the columns at 390x844 and the amber words
    // must paint there too (the corridor math is the same law, measured).
    await new Promise((r) => setTimeout(r, 1500))
    const b10 = await launch()
    try {
        const page10 = await openGame(b10, { url: URL, viewport: { width: 390, height: 844 }, hook: '__cometHDTest', wait: 500 })
        await page10.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await page10.keyboard.press('KeyX')
        await page10.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await page10.evaluate(() => { window.__cometHDTest.game().count = 1 })
        const { TRACK: T10, wallLatAt: wLat10 } = await import('../src/games/CometDrift/track.js')
        const p10 = T10.pts[40]
        const lat10 = T10.ROAD_R + (wLat10(40, 1) - T10.ROAD_R) * 0.6
        await page10.evaluate(({ x, y, a }) => {
            const P = window.__cometHDTest.game().karts[0]
            P.x = x; P.y = y; P.a = a; P.idx = 40; P.hint = 40; P.v = 5.2
            P.spinT = 0; P.driftT = 30; P.charge = 10; P.boostT = 0; P.offroad = false
        }, { x: p10.x + Math.cos(p10.a + Math.PI / 2) * lat10, y: p10.y + Math.sin(p10.a + Math.PI / 2) * lat10, a: p10.a })
        const fired10 = await page10.waitForFunction(() => window.__cometHDTest.game().zigHintT > 0, null, { timeout: 8000 }).then(() => true, () => false)
        ok(fired10, 'the seated sub-tier off-road dump fires the law in the live race (portrait)')
        const px10 = await page10.evaluate(() => {
            const t = window.__cometHDTest
            const z = t.zigLesson()
            if (!z.drawn || z.t <= 60) return null
            const R = z.rect
            const hits = []
            for (const dy of [-2, -5]) for (let i = 0; i < 12; i++) {
                const c = t.hudPixel(Math.round(R.x + R.w * (0.12 + i * 0.069)), R.base + dy)
                hits.push(c.r > 200 && c.g > 110 && c.g < 215 && c.b < 125 && c.r - c.b > 90)
            }
            return { hits: hits.filter(Boolean).length, n: hits.length, z: R, hud: t.hud() }
        })
        ok(!!px10 && px10.hits >= 4, `the panel wears amber words on the phone corridor too (${px10 ? `${px10.hits}/${px10.n}` : 'n/a'} samples)`)
        if (px10) {
            const h = px10.hud; const z = px10.z
            ok(z.x - (h.speed.x + h.speed.w) >= 0 && h.mini.x - (z.x + z.w) >= 0 && z.y - (h.lap.y + h.lap.h) >= 0,
                `the phone band clears the columns (left ${(z.x - h.speed.x - h.speed.w).toFixed(0)}px, right ${(h.mini.x - z.x - z.w).toFixed(0)}px, under the LAP plate ${(z.y - h.lap.y - h.lap.h).toFixed(0)}px)`)
        }
    } finally {
        await b10.close()
    }

    // scout round 7 (#10184): GO! is the RACE's start call, not the lap's.
    // The crossing law re-arms lapStart on every line pass (sim.js:789-790),
    // so the bare window re-opened at the head of lap 2/3/4 and flashed the
    // 52 px callout mid-race (scout frame: LAP 3/4 at 0:00.05 with GO! over
    // the sky band). Start a race, hold the throttle, seat the player just
    // before the seam with every checkpoint bit set — the sim's OWN crossing
    // law then banks the lap and re-arms lapStart — and an in-page sampler
    // rides the whole clock: {tick, phase, lap, drawn} per frame. The window
    // must open at the start (non-vacuous) and stay shut across the boundary
    // (the pre-#10184 build re-fired it for 40 ticks right here).
    await new Promise((r) => setTimeout(r, 1500))
    const bGO = await launch()
    try {
        const pageGO = await openGame(bGO, { url: URL, viewport: { width: 1280, height: 720 }, hook: '__cometHDTest', wait: 500 })
        await pageGO.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await pageGO.keyboard.press('KeyX')
        await pageGO.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await pageGO.evaluate(() => { window.__cometHDTest.game().count = 1 })
        const { TRACK: TGO, CHECKPOINTS: CGO } = await import('../src/games/CometDrift/track.js')
        const runP = pageGO.evaluate(() => new Promise((res) => {
            const t = window.__cometHDTest
            const out = []
            let crossTick = null
            let n = 0
            const s = () => {
                const g = t.game()
                const P = g.karts[0]
                const z = t.go()
                if (crossTick === null && P.lap >= 1) crossTick = g.tick
                out.push({ t: g.tick, ph: g.phase, lap: P.lap, d: z.drawn })
                n++
                if ((crossTick !== null && g.tick - crossTick >= 150) || n >= 2400) { res({ out, crossTick }); return }
                requestAnimationFrame(s)
            }
            requestAnimationFrame(s)
        }))
        await pageGO.keyboard.down('ArrowUp')
        await new Promise((r) => setTimeout(r, 900))
        const pGO = TGO.pts[TGO.pts.length - 3]
        await pageGO.evaluate(({ x, y, a, idx, cp }) => {
            const P = window.__cometHDTest.game().karts[0]
            P.x = x; P.y = y; P.a = a; P.idx = idx; P.hint = idx; P.v = 6
            P.cp = cp; P.spinT = 0; P.driftT = 0; P.boostT = 0; P.offroad = false
        }, { x: pGO.x, y: pGO.y, a: pGO.a, idx: TGO.pts.length - 3, cp: (1 << CGO.length) - 1 })
        const runGO = await runP
        await pageGO.keyboard.up('ArrowUp')
        const startFrames = runGO.out.filter((s) => s.ph === 'race' && s.lap === 0 && s.d)
        // #12920: both coverage floors ride this run's own reach — winFloor.
        // (Boot jank lands in the early window, so a whole-run density would
        // overestimate it; each floor reads its own window's frames.)
        ok(runGO.crossTick !== null, 'the seated kart banks its first lap through the sim\u2019s own crossing law (the boundary event fired)')
        ok(startFrames.length >= winFloor(5, startFrames.length), `GO! opened at the race start on lap 0 (${startFrames.length} frames sampled vs floor ${winFloor(5, startFrames.length)} — the window is not shut by accident)`)
        const ci = runGO.out.findIndex((s) => s.lap >= 1)
        const tail = ci >= 0 ? runGO.out.slice(ci) : []
        const refire = tail.filter((s) => s.d)
        ok(tail.length >= winFloor(100, tail.length) && refire.length === 0,
            `the callout stays shut across the boundary (${tail.length} frames after the crossing vs floor ${winFloor(100, tail.length)}, ${refire.length} drawn — the pre-#10184 build re-fired it for 40 ticks right here)`)
    } finally {
        await bGO.close()
    }

    // scout round 21 (#11463): FINAL LAP opens exactly once per race — on the
    // crossing that makes it lap 4/4 — and never on laps 1-2. The GO! leg's
    // seat-before-the-seam trick, twice: pass 1 crosses into lap 1 with the
    // window shut (the ledger's ordinary chime laps), then the kart is re-seated
    // with the lap counter armed at LAPS - 2 and the gate mask refilled, so the
    // sim's OWN crossing law opens 4/4 and the window runs its 120 ticks. An
    // in-page sampler rides the clock {tick, lap, drawn, at} per frame.
    await new Promise((r) => setTimeout(r, 1500))
    const bFIN = await launch()
    try {
        const pageFIN = await openGame(bFIN, { url: URL, viewport: { width: 1280, height: 720 }, hook: '__cometHDTest', wait: 500 })
        await pageFIN.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await pageFIN.keyboard.press('KeyX')
        await pageFIN.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await pageFIN.evaluate(() => { window.__cometHDTest.game().count = 1 })
        const { TRACK: TFIN, CHECKPOINTS: CFIN } = await import('../src/games/CometDrift/track.js')
        const runPF = pageFIN.evaluate(() => new Promise((res) => {
            const t = window.__cometHDTest
            const out = []
            let cross1 = null
            let cross2 = null
            let n = 0
            const s = () => {
                const g = t.game()
                const P = g.karts[0]
                const z = t.finalLap()
                if (cross1 === null && P.lap >= 1) cross1 = g.tick
                if (cross1 !== null && cross2 === null && P.lap >= 3) cross2 = g.tick
                out.push({ t: g.tick, lap: P.lap, d: z.drawn, at: z.at })
                n++
                if ((cross2 !== null && g.tick - cross2 >= 200) || n >= 3600) { res({ out, cross1, cross2 }); return }
                requestAnimationFrame(s)
            }
            requestAnimationFrame(s)
        }))
        await pageFIN.keyboard.down('ArrowUp')
        await new Promise((r) => setTimeout(r, 900))
        const seatFIN = (lap) => {
            const p = TFIN.pts[TFIN.pts.length - 3]
            return pageFIN.evaluate(({ x, y, a, idx, cp, lp }) => {
                const P = window.__cometHDTest.game().karts[0]
                P.x = x; P.y = y; P.a = a; P.idx = idx; P.hint = idx; P.v = 6
                P.cp = cp; P.spinT = 0; P.driftT = 0; P.boostT = 0; P.offroad = false
                P.lap = lp
            }, { x: p.x, y: p.y, a: p.a, idx: TFIN.pts.length - 3, cp: (1 << CFIN.length) - 1, lp: lap })
        }
        await seatFIN(0)
        await pageFIN.waitForFunction(() => window.__cometHDTest.game().karts[0].lap >= 1, null, { timeout: 15000 })
        await new Promise((r) => setTimeout(r, 400))
        await seatFIN(2) // arm pass 2: the next crossing opens 4/4
        const runF = await runPF
        await pageFIN.keyboard.up('ArrowUp')
        ok(runF.cross1 !== null && runF.cross2 !== null, `both crossings fired through the sim's own law (lap 1 at ${runF.cross1}, the 4/4 opening at ${runF.cross2})`)
        // #12920: every coverage floor rides this run's own reach — winFloor.
        const mid = runF.out.filter((s) => runF.cross1 !== null && runF.cross2 !== null && s.t >= runF.cross1 && s.t < runF.cross2)
        ok(mid.length >= winFloor(15, mid.length) && mid.every((s) => !s.d && s.at === -99),
            `laps 1-2 never open the window (${mid.length} frames between the crossings vs floor ${winFloor(15, mid.length)}, ${mid.filter((s) => s.d).length} drawn, clock never armed)`)
        const open = runF.out.filter((s) => runF.cross2 !== null && s.t >= runF.cross2 && s.t < runF.cross2 + 120 && s.d)
        ok(open.length >= winFloor(5, open.length), `the FINAL LAP callout paints through the 120-tick window (${open.length} frames vs floor ${winFloor(5, open.length)})`)
        // #12920: the poller records the crossing where it first SEES lap>=3 —
        // on a machine that cannot keep up that lands a frame or two after the
        // sim armed (the law's own at = g.tick at the crossing event). The
        // strongest claim the poller can witness at its own resolution is the
        // bracket: at must sit inside [tPrev, cross2], the interval between the
        // last sample that still read lap<3 and the one that read lap>=3. At
        // 60 fps the bracket is one tick wide and this is the shipped equality;
        // an arm-late regression (the window opening dozens of ticks after the
        // crossing) and a deaf event (at = -99) both fall outside it.
        const iC2 = runF.out.findIndex((s) => s.t === runF.cross2)
        const tPrev = iC2 > 0 ? runF.out[iC2 - 1].t : runF.cross2
        const atC2 = iC2 >= 0 ? runF.out[iC2].at : -99
        ok(open.length > 0 && atC2 >= tPrev && atC2 <= runF.cross2,
            `the clock arms on the crossing tick itself (armed at ${atC2}, inside the poller's own bracket [${tPrev}, ${runF.cross2}] — one tick wide at 60 fps; ${open.length} frames painted — a deaf event reddens HERE even when the bracket clause passes)`)
        const tailF = runF.out.filter((s) => runF.cross2 !== null && s.t >= runF.cross2 + 120)
        ok(tailF.length >= winFloor(40, tailF.length) && tailF.every((s) => !s.d), `the window closes on its law (${tailF.length} frames past 120 ticks vs floor ${winFloor(40, tailF.length)}, ${tailF.filter((s) => s.d).length} drawn)`)
    } finally {
        await bFIN.close()
    }

    // #10102: the wrong-way band is PAINTED, not just counted. Seat the
    // player on the road centre facing the course tangent backwards — the
    // spin-out repro's aftermath, minus the donut — and the sim's lit state
    // must answer in the HUD: red words at the contract rect
    // (wrongLesson().rect — #7910's one-geometry law) on the blink's on
    // frames, dark glass on the off frames.
    await new Promise((r) => setTimeout(r, 1500))
    const b11 = await launch()
    try {
        const page11 = await openGame(b11, { url: URL, viewport: { width: 1280, height: 720 }, hook: '__cometHDTest', wait: 500 })
        await page11.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await page11.keyboard.press('KeyX')
        await page11.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await page11.evaluate(() => { window.__cometHDTest.game().count = 1 })
        const { TRACK: T11 } = await import('../src/games/CometDrift/track.js')
        const p11 = T11.pts[40]
        await page11.evaluate(({ x, y, a }) => {
            const P = window.__cometHDTest.game().karts[0]
            P.x = x; P.y = y; P.a = a + Math.PI; P.idx = 40; P.hint = 40; P.v = 6
            P.spinT = 0; P.wrongT = 0
        }, { x: p11.x, y: p11.y, a: p11.a })
        const fired11 = await page11.waitForFunction(() => window.__cometHDTest.game().karts[0].wrongWay, null, { timeout: 15000 }).then(() => true, () => false)
        ok(fired11, 'a backwards heading at rolling speed lights the sim\'s wrong-way state in the live race (desktop)')
        const run11 = await page11.evaluate(() => new Promise((res) => {
            const t = window.__cometHDTest
            let px = null
            let on = 0
            let off = 0
            let n = 0
            const s = () => {
                const w = t.wrongLesson()
                if (w.drawn) on++; else off++
                if (!px && w.drawn) {
                    const R = w.rect
                    const hits = []
                    for (const dy of [-2, -5]) for (let i = 0; i < 12; i++) {
                        const c = t.hudPixel(Math.round(R.x + R.w * (0.12 + i * 0.069)), R.base + dy)
                        hits.push(c.r > 200 && c.g < 130 && c.b < 130 && c.r - c.g > 90)
                    }
                    px = { hits: hits.filter(Boolean).length, n: hits.length }
                }
                if (n < 240 && t.game().karts[0].wrongWay) { n++; requestAnimationFrame(s) }
                else res({ px, on, off })
            }
            requestAnimationFrame(s)
        }))
        ok(!!run11.px && run11.px.hits >= 4, `the band wears red words at the contract rect (${run11.px ? `${run11.px.hits}/${run11.px.n}` : 'n/a'} samples; pre-#10102 nothing drew here)`)
        ok(run11.on > 0 && run11.off > 0, `the band blinks on the 8-tick cadence while lit (${run11.on} on-frames, ${run11.off} off-frames)`)
    } finally {
        await b11.close()
    }

    // #10102 gap 2: the gap readout is PAINTED, not just counted. Seat the
    // player ahead of the field with an odo edit (the next rank seats P1 —
    // the readout's LEAD case) and the HUD must answer: gold LEAD at the
    // ahead cell, the trailing rival's length gap in white at the behind
    // cell, both at the contract rect (#7910's one-geometry law).
    await new Promise((r) => setTimeout(r, 1500))
    const b12 = await launch()
    try {
        const page12 = await openGame(b12, { url: URL, viewport: { width: 1280, height: 720 }, hook: '__cometHDTest', wait: 500 })
        await page12.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await page12.keyboard.press('KeyX')
        await page12.waitForFunction(() => window.__cometHDTest.screen() === 'race', null, { timeout: 8000 })
        await page12.evaluate(() => { window.__cometHDTest.game().count = 1 })
        await page12.evaluate(() => {
            const K = window.__cometHDTest.game().karts
            // a deficit no rival closes inside the sample window (odo units,
            // ~9/tick at full chat: 3000+ is five seconds of chasing)
            for (let i = 1; i < K.length; i++) K[i].odo = K[0].odo - 3000 - i * 60
        })
        const led12 = await page12.waitForFunction(() => window.__cometHDTest.game().karts[0].place === 1, null, { timeout: 8000 }).then(() => true, () => false)
        ok(led12, 'the seated odo edit crowns the player P1 in the live race (the readout\'s LEAD case)')
        const run12 = await page12.evaluate(() => new Promise((res) => {
            const t = window.__cometHDTest
            let px = null
            let n = 0
            const s = () => {
                const gr = t.gapReadout()
                if (!px && gr.drawn) {
                    const G = gr.rect
                    const gold = []
                    const bright = []
                    for (let i = 0; i < 10; i++) {
                        const ax = Math.round(G.x + G.w * (0.08 + i * 0.026))
                        const bx = Math.round(G.x + G.w * (0.56 + i * 0.026))
                        gold.push(t.hudPixel(ax, Math.round(G.y + G.h * 0.82)))
                        bright.push(t.hudPixel(bx, Math.round(G.y + G.h * 0.82)))
                    }
                    px = {
                        gold: gold.filter((c) => c.r > 200 && c.g > 150 && c.b < 130).length,
                        bright: bright.filter((c) => c.r > 190 && c.g > 200 && c.b > 210).length,
                    }
                }
                if (gr.drawn && n < 120) { n++; requestAnimationFrame(s) } else res({ px, drawn: gr.drawn })
            }
            requestAnimationFrame(s)
        }))
        ok(run12.drawn, 'the gap readout draws through the race (gapReadout().drawn)')
        ok(!!run12.px && run12.px.gold >= 2, `the ahead cell wears LEAD in gold at the contract rect (${run12.px ? run12.px.gold : 0}/10 samples; pre-#10102 nothing drew here)`)
        ok(!!run12.px && run12.px.bright >= 2, `the behind cell wears the rival's length gap in white (${run12.px ? run12.px.bright : 0}/10 samples)`)
        const clr12 = await page12.evaluate(() => {
            const h = window.__cometHDTest.hud()
            const G = h.gap
            return { under: G.y - (h.speed.y + h.speed.h), right: h.mini.x - (G.x + G.w), inside: G.y + G.h <= h.H }
        })
        ok(clr12.under >= 0 && clr12.right >= 0 && clr12.inside, `the gap panel clears the speed column and the minimap lane (under ${clr12.under.toFixed(0)}px, right ${clr12.right.toFixed(0)}px, inside the frame ${clr12.inside})`)
    } finally {
        await b12.close()
    }

    // #478 item 9: device-loss self-heal, retested headlessly. ?gl=webgl-node
    // pins three's WebGPU renderer onto its WebGL backend (forceWebGL — no
    // adapter needed), the exact state the refuge exists for; WEBGL_lose_context
    // then kills the context and the game must rebuild itself without dying.
    await new Promise((r) => setTimeout(r, 2000))
    const b5 = await launch()
    try {
        const page5 = await openGame(b5, { url: BASE + '?gl=webgl-node', viewport: { width: 640, height: 360 }, hook: '__cometHDTest', wait: 500 })
        await page5.waitForFunction(() => window.__cometHDTest.ready() && window.__cometHDTest.backend() === 'webgl2', null, { timeout: 20000 })
        ok(true, '?gl=webgl-node pins the three WebGL-node backend (the device-loss state, deterministically)')
        const stashed = await page5.evaluate(() => window.__cometHDTest.hasNodeGL())
        ok(stashed === true, 'the node backend stashes its live GL context at boot (heartbeat + heal are not blind)')
        const lost = await page5.evaluate(() => window.__cometHDTest.simulateDeviceLoss())
        ok(lost === true, 'WEBGL_lose_context fired on the live node-backend canvas')
        await page5.waitForFunction(() => window.__cometHDTest.backend() === 'webgl2-legacy', null, { timeout: 20000 }).catch(() => {})
        ok((await page5.evaluate(() => window.__cometHDTest.backend())) === 'webgl2-legacy', 'device loss self-heals into the legacy refuge (no manual reload)')
        const t1 = await page5.evaluate(() => window.__cometHDTest.game().tick)
        await page5.waitForTimeout(400)
        const t2 = await page5.evaluate(() => window.__cometHDTest.game().tick)
        ok(t2 > t1, `the sim keeps ticking through and after the rebuild (${t1} -> ${t2})`)
        const px5 = await page5.evaluate(() => {
            const src = document.querySelector('canvas')
            const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90
            const x = cv.getContext('2d'); x.drawImage(src, 0, 0, 160, 90)
            const d = x.getImageData(0, 0, 160, 90).data
            let min = 255; let max = 0
            for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; min = Math.min(min, l); max = Math.max(max, l) }
            return { min, max }
        })
        ok(px5.max - px5.min > 60, `the rebuilt canvas draws a real world again, not the dead black (${px5.min}..${px5.max})`)
    } finally {
        await b5.close()
    }

    // Round-9 scout (#10236): the wall-ride seat's sink law, on the scout's
    // OWN reproduction (R2: 2.6 s of gas, 2 s of right steer into the berm,
    // throttle held) — the deep slide that sank the kart to NDC y -0.98 with
    // the block dead and -0.87 with the height term alone (scout frames
    // 08-wall / 21-wall-1 / 31-phone; the fix's own witnesses, two identical
    // runs: sustained seat -0.49, worst -0.73). The on-line seat is the
    // identity (first window); the spin seat stays #8542's law (the sample
    // excludes spinT > 0).
    //
    // Tick budgets, not wall-clock windows (load hardening, filed under the
    // #10236 follow-up bug): under load the page's rAF fps collapses —
    // measured on a loaded box: 27 off-line samples inside the old 3.2 s
    // wall window, the SAME deep slide (lift 4.77u) sampled at a fifth the
    // rate — and a frame-counted window then FAILS the shipped code for lack
    // of samples, not law. Every phase below is budgeted in SIM ticks (the
    // 60tps clock the scout's reproduction rides; the gas comment's own
    // promise — "a slow CI box does not stretch the approach" — only holds in
    // sim time) and each sampler closes when its tick COVERAGE is reached, so
    // a slow box samples the same slide with fewer, wider samples instead of
    // missing it. The measurement thresholds (16 on-line ticks / 60 grind
    // ticks / -0.62 / -0.65 / -0.85 / 3.5u) are the calibrated ones,
    // untouched.
    await new Promise((r) => setTimeout(r, 1500))
    const bSA = await launch()
    try {
        const pageSA = await openGame(bSA, { url: URL, viewport: { width: 1280, height: 720 }, hook: '__cometHDTest', wait: 500 })
        await pageSA.waitForFunction(() => window.__cometHDTest.ready(), null, { timeout: 20000 })
        await pageSA.keyboard.press('KeyX')
        // phase 'race', not screen(): screen flips at race CREATION, while
        // the countdown still locks input — a gas held through the lock is a
        // shorter gas (the first gate draft measured a shallow 3.5u lift, the
        // blend fired at half strength, and the mutation looked like a no-op).
        // Phase 'race' is the input-live moment — the scout's own
        // reproduction waits on exactly this.
        await pageSA.waitForFunction(() => window.__cometHDTest.game().phase === 'race', null, { timeout: 30000 })
        await pageSA.keyboard.down('ArrowUp')
        const gas0 = await pageSA.evaluate(() => window.__cometHDTest.game().tick)
        // the on-line window samples FIRST, at speed, on the line — the
        // blend's off-line gate is false here and the seat is the identity.
        // Closes at 30 sim ticks of coverage (a sample's covered = the ticks
        // since the previous sample; 1 on a 60fps box, wider under load).
        const runA = await pageSA.evaluate(() => new Promise((res) => {
            const t = window.__cometHDTest
            const out = []
            let last = null; let cov = 0; let n = 0
            const wall = Date.now()
            const s = () => {
                const g = t.game()
                const P = g.karts[0]
                const covered = last === null ? 1 : Math.max(1, g.tick - last)
                last = g.tick
                out.push({ y: t.kartNdc().y, off: !!P.offroad, spin: P.spinT, cov: covered })
                cov += covered
                n++
                if (cov >= 30 || n >= 600 || Date.now() - wall > 60000) { res(out); return }
                requestAnimationFrame(s)
            }
            requestAnimationFrame(s)
        }))
        // the scout's R2 reproduction to the word: gas to 2.6 s of SIM
        // (156 ticks), then 2 s (120 ticks) of right steer into the berm,
        // throttle held through the slide
        await pageSA.waitForFunction((n) => window.__cometHDTest.game().tick >= n, gas0 + 156, { timeout: 60000 })
        await pageSA.keyboard.down('ArrowRight')
        const steer0 = await pageSA.evaluate(() => window.__cometHDTest.game().tick)
        await pageSA.waitForFunction((n) => window.__cometHDTest.game().tick >= n, steer0 + 120, { timeout: 60000 })
        await pageSA.keyboard.up('ArrowRight')
        // the slide window: closes at 90 ticks of off-line coverage (the
        // 60-tick gate threshold plus margin), capped at 600 sim ticks /
        // 2000 samples / 60 s wall so a slide that ends early still closes
        const runSA = await pageSA.evaluate(() => new Promise((res) => {
            const t = window.__cometHDTest
            const out = []
            let last = null; let t0 = null; let grindCov = 0; let n = 0
            const wall = Date.now()
            const s = () => {
                const g = t.game()
                const P = g.karts[0]
                const covered = last === null ? 1 : Math.max(1, g.tick - last)
                last = g.tick
                if (t0 === null) t0 = g.tick
                const seat = t.cameraSeat()
                const nd = t.kartNdc()
                out.push({ y: nd.y, off: !!P.offroad, spin: P.spinT, lift: seat.pos[1] - seat.roadY, cov: covered })
                if (P.offroad && P.spinT === 0) grindCov += covered
                n++
                if (grindCov >= 90 || n >= 2000 || g.tick - t0 >= 600 || Date.now() - wall > 60000) { res(out); return }
                requestAnimationFrame(s)
            }
            requestAnimationFrame(s)
        }))
        await pageSA.keyboard.up('ArrowUp')
        const onLine = runA.filter((s) => !s.off)
        const grind = runSA.filter((s) => s.off && s.spin === 0)
        const ticksOf = (a) => a.reduce((x, s) => x + s.cov, 0)
        const onLineTicks = ticksOf(onLine)
        const grindTicks = ticksOf(grind)
        const worstOn = onLine.length ? Math.min(...onLine.map((s) => s.y)) : 0
        const worstGrind = grind.length ? Math.min(...grind.map((s) => s.y)) : 0
        const meanGrind = grind.length ? grind.reduce((a, s) => a + s.y, 0) / grind.length : 0
        const maxLift = grind.length ? Math.max(...grind.map((s) => s.lift)) : 0
        ok(onLineTicks >= 16 && worstOn >= -0.62, `the on-line seat keeps its shipped composition (${onLine.length} frames / ${onLineTicks} ticks, worst NDC y ${worstOn.toFixed(2)} — the blend is the identity here)`)
        ok(grindTicks >= 60 && maxLift >= 3.5, `the grind seat engages the deep eye lift (${grind.length} off-line frames / ${grindTicks} ticks, lift peak ${maxLift.toFixed(2)}u above the road over the ~2.6u base seat — the scout's own slide read 4.8-5.0)`)
        ok(meanGrind >= -0.65, `the sustained wall-ride seat keeps the kart mid-frame (mean NDC y ${meanGrind.toFixed(2)} over ${grindTicks} grind ticks; the block dead reads -0.86 — the kart hugs the bottom edge)`)
        ok(worstGrind >= -0.85, `the worst slide frame stays composed (NDC y ${worstGrind.toFixed(2)}; the block dead reads -0.98 — one pixel from the bottom edge, and the scout's own frame 08 lost the kart entirely)`)
    } finally {
        await bSA.close()
    }
}

// ---- #502 item 4: HD banking cue ----------------------------------------------------
// Outside strata climb with bankAt through Sandbank's sweepers (a taller wall
// against the lean); Sunset Gulch's canyon keeps uniform strata.
{
    const probe = (id) => {
        selectCourse(id)
        let cov = 0; let maxRise = 0
        for (let i = 0; i < TRACK.N; i++) {
            const s = -Math.sign(TRACK.pts[i].k) || 1
            const rise = wallTopSideAt(i, s) - wallTopSideAt(i, -s)
            if (rise >= 0.6 * BANK_RISE) cov++
            if (rise > maxRise) maxRise = rise
        }
        selectCourse('gulch')
        return { cov: cov / TRACK.N, maxRise }
    }
    const bk = probe('sandbank')
    ok(bk.cov >= 0.15 && bk.maxRise >= 0.95,
        `banking: Sandbank sweepers raise the outside strata (coverage ${(bk.cov * 100).toFixed(1)}%, peak +${bk.maxRise.toFixed(2)}m)`)
    const gk = probe('gulch')
    ok(gk.cov === 0 && gk.maxRise < 0.6 * BANK_RISE, `banking: Gulch canyon strata stay uniform (peak +${gk.maxRise.toFixed(2)}m)`)
    const bs = trackGeometryStats()
    ok(Object.values(bs.stats).every((s) => s.nan === 0), 'banking: raised wall ribbons stay finite (no NaNs)')
}

// ---- #7894: the player feedback names --------------------------------------------------
// The shared sim (CometDrift/sim.js) names the player kart 'COMET' and every
// event carries who: k.name — so the HD gates that fire on the player's own
// race feedback (bump thud, lap chime, best-lap ledger, spin shake) must
// listen for 'COMET', exactly like the GP twin (CometDrift/index.jsx:356).
// #7894 left 'PLAYER' on the spin gate with the note "the player never
// spins" — true of GAMEPLAY (decide() runs brain(karts[0], skill 1.0,
// driftSmart), which never reaches the spin line), but 'PLAYER' is nobody's
// name: the gate was deaf to every spin the sim could emit, CPU spins
// included (they carry rival names — 'COMET' can never fire on one). The
// sim's own spin() helper is the only path that can spin the player kart,
// and #9866's run-off repro rides exactly that path. #9866 renamed the spin
// gate; 'PLAYER' is gone from the feedback family entirely.
console.log("player feedback names (#7894 + #9866 — the race feedback rides the sim's own name):")
{
    const jsx = readFileSync(SHARD, 'utf8')
    ok(jsx.includes(W1), 'the bump-thud gate listens for COMET (the sim names the player kart)')
    ok(jsx.includes(W2), 'the lap-chime gate listens for COMET')
    ok(jsx.includes(W3), 'the best-lap ledger gate listens for COMET')
    ok(jsx.includes(W4), 'the spin shake gate listens for COMET (#9866 — the sim helper is the only path that can spin the player)')
    const players = (jsx.match(/who === 'PLAYER'/g) || []).length
    ok(players === 0, `no feedback gate listens for 'PLAYER' — it is nobody's name (count=${players})`)
}

// #8572: the field's voices ride the twin's proximity law. Rival boosts,
// bumps, links and laps were silent in the HD sink (the twin's #440 item-5
// law gave the distant boost a voice; the HD field heard nothing but the
// player's own feedback). The new law is the same curve: capped at the
// rival-boost ceiling, linear fade to silence at the mute radius, `far`
// past `near` for the triangle timbre. --mutate-voice kills the curve and
// --mutate-rivalsink lifts the stacking cap; both MUST redden these gates.
console.log('rival voices ride the proximity law (#8572):')
{
    const S = await import('file://' + SIM + '?t=' + (Date.now() + 8572))
    ok(S.RIVAL_BOOST.near === 140 && S.RIVAL_BOOST.mute === 700 && S.RIVAL_BOOST.maxVol === 0.07,
        'law constants unchanged: near 140, mute 700, ceiling 0.07')
    const at0 = S.rivalVoiceFx(0, 0.15), at350 = S.rivalVoiceFx(350, 0.15), at700 = S.rivalVoiceFx(700, 0.15)
    ok(at0.vol === S.RIVAL_BOOST.maxVol && at700.vol === 0, 'endpoints: capped at the ceiling beside the player, silence at the mute radius')
    ok(at350.vol > 0 && at350.vol < at0.vol, 'linear fade between — the closer, the louder')
    ok(S.rivalVoiceFx(0, 0.4).vol <= S.RIVAL_BOOST.maxVol, 'the ceiling holds — even a loud source never stacks past the cap')
    ok(S.rivalVoiceFx(0, 0.15).far === false && S.rivalVoiceFx(140, 0.15).far === false && S.rivalVoiceFx(141, 0.15).far === true,
        'far is the timbre boundary: false up to 140u, true past it')
    // Sink side: the collection + playback pins (source strings, the
    // cometcheck rival-boost gate style — the sink is JSX, not node-importable).
    const jsx = readFileSync(SHARD, 'utf8')
    ok(jsx.includes('const rivalOf = (ev) => g.karts.find((k) => k.name === ev.who)'), 'sink: rival lookup by event name')
    for (const k of ['boost', 'link', 'bump', 'lap']) ok(jsx.includes(`distant.push({ kind: '${k}'`), `sink: the ${k} voice is collected`)
    ok(jsx.includes('fx: rivalBoostFx(Math.hypot(K.x - P0.x, K.y - P0.y), ev.tier)'), 'sink: the rival boost rides the twin law (raw plane distance)')
    ok(jsx.includes('distant.sort((a, b) => b.fx.vol - a.fx.vol)'), 'sink: loudest rival voice first')
    ok(jsx.includes('for (const d of distant.slice(0, 2))'), 'sink: the nearest-two stacking cap (#440 item 5)')
    ok(jsx.includes('if (d.fx.vol < 0.004) break'), 'sink: the same silence floor as the twin')
    ok(jsx.includes("const timbre = d.fx.far ? 'triangle' : 'square'"), 'sink: triangle timbre when far, square when near')
}

// ---- #718: the floor follows the course ------------------------------------------------
// The sand floor was a flat plane at -1.5 (a Gulch fit); #518's elevation work
// sank Sandbank to -3.1 and Corkscomb to -4.8, so road, kart and camera drove
// UNDER the sand for ~a quarter of those laps. The floor now hangs below the
// selected course's lowest cambered asphalt edge. --mutate-floor pins it back
// to -1.5 and must redden the per-course gates.
console.log('floor vs elevation (#718 — nothing drives under the sand):')
{
    const F7 = await import('file://' + SCENE + '?t=' + (Date.now() + 718))
    const { courseFloorY, asphaltMinY, elevAt, buildMesas: bm7 } = F7
    ok(F7.FLOOR_DUSK === -1.5 && F7.FLOOR_MARGIN >= 0.5, `floor constants: dusk plane -1.5, a real ${F7.FLOOR_MARGIN}u margin`)
    for (const c of COURSES) {
        selectCourse(c.id)
        const f = courseFloorY(); const lo = asphaltMinY()
        const cm = Math.min(...Array.from({ length: TRACK.N }, (_, i) => elevAt(i)))
        ok(lo > f, `${c.short}: lowest cambered asphalt ${lo.toFixed(2)}u clears the floor ${f.toFixed(2)}u`)
        ok(f <= lo - 0.5, `${c.short}: floor hangs ≥0.5u under the road (${(lo - f).toFixed(2)}u of margin)`)
        ok(f <= F7.FLOOR_DUSK, `${c.short}: floor never rises above the dusk plane`)
        ok(cm + 2.2 > f, `${c.short}: the chase eye (≥2.2u over the crown, shake included) stays above the floor`)
    }
    selectCourse('gulch')
    ok(courseFloorY() === Math.min(-1.5, asphaltMinY() - F7.FLOOR_MARGIN), 'the Gulch floor obeys the same law (no special case)')
    ok(courseFloorY() < -1.49 - 0.5, `Gulch's 0.01 clearance got a real margin (floor ${courseFloorY().toFixed(2)}u vs road -1.49u)`)
    const SRCF = readFileSync(SHARD, 'utf8')
    ok(/floor\.position\.set\(A\.cx, floorY, A\.cz\)/.test(SRCF) && /buildMesas\(t\.mesa, floorY\)/.test(SRCF), 'index.jsx drops floor AND mesas to the course floor in buildHorizon')
    ok(!SRCF.includes('A.cx, -1.5'), 'the flat -1.5 floor literal is gone from index.jsx')
    const mesas = bm7(0x123456, -3).children
    ok(mesas.every((m) => Math.abs(m.position.y - m.geometry.parameters.height / 2 + 2.9) < 1e-9), 'mesas sink with the floor (base = floor + 0.1u)')
    ok(bm7(0x123456, -3).children[0].position.y < bm7(0x123456).children[0].position.y - 1.4, 'a deeper floor puts every mesa below its dusk footing')
}

console.log(`\ncometdrifthdcheck: ${pass} pass, ${fail} fail`)
if (MUTATE || MUTATE_CHIME || MUTATE_BLOOM || MUTATE_WHO || spinmutat || streakmutat || starmutat || wallmutat || hudmutat || skinmutat || regmutat || healmutat || floormutat || gantrymutat || dunemutat || wmmutat || rubbermutat || attracthudmutat || coursemutat || seataimmutat || seatlapmutat || sightmutat || segmutat || eyemutat) process.exit(fail > 0 ? 0 : 1)
process.exit(fail > 0 ? 1 : 0)
