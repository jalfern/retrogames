// ROBOT SIM KIT — sim factory (issue #1141 stage 1).
//
// createRobotSim(seed) assembles a deterministic manipulation scene: bench,
// drivable arm + gripper, drawer on real rails, spring-hinged cabinet, one
// crate and one can at seeded spots. Two tasks, both required to win:
//   A  open drawer → put the crate in → close the drawer
//   B  open cabinet door → stow the can → let the door swing shut
// Refusals are physical: closing the drawer on a crate left on the rail track
// blocks (STAND CLEAR), closing the gripper on nothing holds nothing, and the
// door cannot swing through the can.
//
// Inputs (all three methods, one pad per tick, Plaicraft #1141):
//   stick/dpad  x lateral, y depth (stick up = reach out); hold b = lift mode.
//   a           grab / release (latches handles too).
//   pointer tap (from the game, after its raycast): tap prop = grab it there;
//               tap open space while holding = carry and drop it there;
//               tap drawer/door = open it; tap drawer cavity = drop inside.
// Pure Node + browser. No DOM, no React, no three.js.

import { createWorld, installMaterials, mulberry32, poseHash, poseTrack, boxOverlapsBody, TICK_DT, CANNON } from './physics.js'
import { createArm } from './arm.js'
import { applyInertiaFloors } from './arm.js'
import { createBench, createDrawer, createCabinet, createCrate, createCan, BENCH_TOP } from './props.js'

export { BENCH_TOP }
export { createEpisode, validateEpisode, episodeDownload, exportEpisodes, saveEpisode, loadEpisodes, episodeStats } from './episode.js'
export { forwardKinematics, planarIK, forceClosureFor, JOINT_SPECS, LINK_MASSES, INERTIA_FLOORS, applyInertiaFloors, SLIP_EMA, SLIP_SLACK, SLIP_GRIND, GRIND_EMA } from './arm.js'
export { Rail } from './physics.js'
export { ASSETS, SLOTS, assetFor, gateFor, manifestSummary, MANIFEST_REV, SIMREADY_LIBRARY } from './assets.js'

export const BASE = [0, BENCH_TOP, -0.30]
export const WIN_TICKS = 4200
// Transit lift 1.34 clears every prop AND the carried payload: a held can
// hangs ~120 mm below the grasp point, so its bottom sweeps ~1.22 — the
// old 1.30 transit clipped the open door top (1.16) and ground the weld
// out (the canIn slip on seeds 5/9/12). Door top 1.16, drawer wall 0.99.
// Shared by the autopilot and the tap place macro (#12059): local lowers
// happen only at the work point, straight down, never across a prop path.
export const TRANSIT = 1.34

const SUBGOALS = {
    drawerOpen: 50,
    crateIn: 100,
    drawerClosed: 50,
    doorOpen: 50,
    canIn: 100,
    doorClosed: 50,
}

export function createRobotSim(seed = 0, opts = {}) {
    const world = createWorld()
    const mats = installMaterials(world)
    createBench(world, mats)
    const arm = createArm(world, mats, { base: BASE, mobileBase: !!opts.mobileBase })
    const drawer = createDrawer(world, mats)
    const cabinet = createCabinet(world, mats)
    const rng = mulberry32((seed * 2654435761 >>> 0) ^ 0x9e3779b9)
    // Pockets chosen clear of every prop path: the drawer spans x −0.04..0.36
    // (can pocket right of it with ≥60 mm margin — an earlier band clipped the
    // drawer's front corner and the closing drawer flung the can off the
    // bench), the open door stands at x≈-0.13, and both stay inside the arm's
    // reach sphere (R=0.63).
    const crate = createCrate(world, mats, { x: 0.0 + rng() * 0.08, y: BENCH_TOP + 0.0325 + 0.05, z: 0.235 + rng() * 0.02 })
    const can = createCan(world, mats, { x: 0.42 + rng() * 0.04, y: BENCH_TOP + 0.045 + 0.02, z: -0.05 + rng() * 0.04 })

    const tracked = [crate, can, drawer.body, cabinet.body, arm.bodies.hand]
    // Snapshot/restore must carry the whole dynamic chain (stage 4a): the
    // state() hash covers the hand, but the link bodies' motion is what
    // makes the next step replayable.
    const snapBodies = () => {
        const extra = [arm.bodies.yoke, arm.bodies.upper, arm.bodies.fore, arm.bodies.fingerL, arm.bodies.fingerR]
        if (arm.bodies.basePlate) extra.push(arm.bodies.basePlate)
        if (arm.rigid && arm.bodies.base.mass > 0) extra.push(arm.bodies.base)
        return tracked.concat(extra)
    }
    const goals = { drawerOpen: false, crateIn: false, drawerClosed: false, doorOpen: false, canIn: false, doorClosed: false }
    const methods = []
    const queue = []
    let tick = 0
    let score = 0
    let done = false
    let prevA = false
    let latchNote = null
    let latchOff = 0.088
    let doorRamp = 0
    let doorTarget = -1.45
    let slips = 0

    const noteMethod = (m) => { if (m && !methods.includes(m)) methods.push(m) }

    const EV = []
    const ev = (e) => { EV.push(`${tick}:${e} a=${cabinet.angle().toFixed(2)} dz=${drawer.amount().toFixed(3)} held=${arm.held}`) }

    const latchHandle = () => {
        const gp = arm.graspPoint()
        const dh = drawer.handlePos()
        if (Math.hypot(gp[0] - dh.x, gp[1] - dh.y, gp[2] - dh.z) < 0.06) {
            arm.latchTo(drawer.body)
            latchNote = 'drawer'
            // Delta coupling: the drawer follows the hand's DISPLACEMENT from
            // the latch point, never an absolute offset — latching from a few
            // cm away must not yank the drawer to the rail stop.
            latchOff = gp[2] - drawer.amount()
            return true
        }
        const ch = cabinet.handlePos()
        // 0.10 latch radius (was 0.08): the handle is a marker point on the
        // panel — a 70 mm palm that centers within 100 mm of it can reach the
        // handle for the drag law regardless of flex in the wrist. 0.08 was
        // tuned when the hand landed instantly (kinematic stage 3); the rigid
        // chain settles with a few cm of flex and the close-latch missed at
        // 0.09-0.11 on seeds 3/9/10 while physically straddling the handle.
        if (Math.hypot(gp[0] - ch.x, gp[1] - ch.y, gp[2] - ch.z) < 0.10) {
            arm.latchTo(cabinet.body)
            cabinet.setHeld(true)
            latchNote = 'door'
            doorRamp = cabinet.angle()
            doorTarget = doorRamp < -0.5 ? 0 : -1.45
            return true
        }
        return false
    }

    const pressA = () => {
        if (arm.lock || arm.weld || arm.held) {
            if (latchNote === 'door') cabinet.setHeld(false)
            arm.drop()
            ev(`drop:${latchNote}`)
            latchNote = null
            return null
        }
        if (latchHandle()) { ev(`latch:${latchNote}`); return arm.held }
        const gp = new CANNON.Vec3(...arm.graspPoint())
        let best = null
        let bd = 0.11
        for (const b of [crate, can]) {
            const d = gp.distanceTo(b.position)
            if (d < bd) { bd = d; best = b }
        }
        if (best) arm.tryGrab([best])
        if (!arm.held && arm.gripRefused) ev(`refused:${arm.gripRefused.slot}`)
        return arm.held
    }

    const tap = (id, point) => {
        noteMethod('pointer')
        // #12059: latest intent wins. A stale sequence (e.g. a lower the servo
        // never reached) must not block the next tap behind it at the queue head.
        queue.length = 0
        // #12059: ...and a new intent must not inherit the old one's LATCH.
        // The arm links are dynamic (stage 4a): yanking the queue away while
        // the hand is welded to a handle leaves the drag-coupling loading the
        // servo — the next macro's go step sags a centimetres short of its
        // target and never pops (measured: crate-grab stalled at a 34 mm
        // residual on 5/12 seeds with the drawer latch still on). Release
        // first; the fixture stays where it is (rails hold, the door detents).
        if (latchNote) {
            if (latchNote === 'door') cabinet.setHeld(false)
            arm.drop()
            latchNote = null
        }
        const flyY = Math.min(TRANSIT, arm.work.y[1])
        if (id === 'crate' || id === 'can') {
            const b = id === 'crate' ? crate : can
            if (arm.weld) {
                // #12059: carrying + a prop tap = drop intent (README: carry
                // and drop there). Drop OVER the prop, never through it — the
                // grab macro's lower would drive the hung payload (~120 mm
                // below the grasp) into the bench.
                queue.push({ kind: 'go', x: b.position.x, y: flyY, yTol: 0.18, z: b.position.z, tol: 0.03 }, { kind: 'drop' })
                return 'drop-over-prop'
            }
            // #12059: mirror the autopilot's proven grab shape — cross above
            // the prop, lower straight down (its toCrate/toCan + lowerCrate/
            // lowerCan legs), then press. NOT at TRANSIT: the empty hand only
            // needs prop clearance (tops ≤ 0.99; 1.15 leaves the palm ~12 cm
            // clear), and at low altitude the setTarget servo has proven 0.02
            // xz authority — at saturated reach (~1.26 under a commanded
            // 1.32) gravity sag stalls an open-loop go 37 mm short of any
            // tight tol (measured, 12/12 seeds). The autopilot crosses at
            // TRANSIT because the CARRIED payload needs fixture clearance;
            // the carry legs below keep that altitude.
            const GRAB_Y = 1.15
            // #12059: the macro ends with a LIFT (see the 'lift' step) — the
            // prop must clear the bench before the player's next tap, or the
            // idle sag transient sheds the weld (~31t fuse, measured).
            queue.push({ kind: 'go', x: b.position.x, y: GRAB_Y, z: b.position.z, tol: 0.03 }, { kind: 'lower', to: b.position.y + 0.09 }, { kind: 'grab', prop: b }, { kind: 'lift', to: b.position.y + 0.21 })
            return 'grab'
        }
        // #12059: carrying + a point = place, ahead of the drawer/door open
        // macros below — those end in unlatch -> arm.drop(), which dumped the
        // payload in FRONT of the fixture instead of into it. README contract:
        // "point-while-holding = carry and drop there". The open macros stay
        // for the empty hand (the autopilot's proven order: open first, then
        // pick, then place).
        if (point && (arm.held || arm.weld)) {
            // Route mirrors the autopilot's proven shape: lift to TRANSIT,
            // cross at altitude, lower ONLY at the work point (a low straight
            // transit dragged the payload through the bench and fixture
            // geometry). The target is the fixture pointed at, not the raw
            // hit: a tap on a drawer wall or cabinet side would otherwise
            // land the payload on the rim instead of in the cavity/interior.
            // Fly height: TRANSIT, or the work-envelope ceiling when TRANSIT
            // exceeds reach — setTarget clamps, and a clamped axis leaves a
            // permanent residual that the go step's 3D arrival pop would
            // never shrink inside tol. (flyY hoisted to the tap() top.)
            let tx = point[0]
            let tz = point[2]
            // Payload-clearing hand height over a bench/prop drop: the
            // autopilot's dropCanIn/lowerCanIn altitude (BENCH_TOP + 0.145).
            let low = Math.max(point[1] + 0.055, BENCH_TOP + 0.145)
            if (id === 'drawer') {
                // Autopilot toDrawer/lowerIn: tray centre, hand 1.005 — the
                // height that drops the crate into the cavity.
                tx = drawer.body.position.x
                tz = drawer.body.position.z
                low = 1.005
            } else if (id === 'door') {
                // Autopilot leg-3 doorway end = cabinet interior centre, and
                // the proven dropCanIn height — a tap on the cabinet TOP
                // (hit y 1.16) must not drop the payload from 1.215.
                tx = -0.26
                tz = -0.225
                low = BENCH_TOP + 0.145
            }
            if (id === 'door') {
                // Three-leg approach with the autopilot's proven constants
                // (#1570): pull forward clear of the open door's swing zone
                // (z 0.26), cross to the doorway x at that safe z, then push
                // straight back in. A straight transit wedged seeds 3/10 in
                // the column∧cabinet groove.
                queue.push(
                    { kind: 'go', x: arm.graspPoint()[0], y: flyY, yTol: 0.18, z: 0.26, tol: 0.03 },
                    { kind: 'go', x: tx, y: flyY, yTol: 0.18, z: 0.26, tol: 0.03 },
                    { kind: 'go', x: tx, y: flyY, yTol: 0.18, z: tz, tol: 0.03 },
                    { kind: 'lower', to: low },
                    { kind: 'drop' },
                )
            } else {
                queue.push(
                    { kind: 'go', x: tx, y: flyY, yTol: 0.18, z: tz, tol: 0.03 },
                    { kind: 'lower', to: low },
                    { kind: 'drop' },
                )
            }
            return 'place'
        }
        if (id === 'drawer') {
            // #12059: pull-back trimmed to handle.z+0.20 — the old +0.34
            // landed at z 0.428, past the work envelope ceiling (0.42): the
            // clamp left a residual the go-arrival check had to squeeze
            // under tol. The delta coupling only needs ~0.15 m of hand
            // travel to drag the rail to its 0.10 max anyway. The 20-tick
            // hold guarantees the rail (0.006/tick) clears the 0.05 open
            // threshold before the latch releases.
            queue.push({ kind: 'go', x: drawer.handle.x, y: drawer.handle.y + 0.09, z: drawer.handle.z - 0.01, tol: 0.02 }, { kind: 'lower', to: drawer.handle.y + 0.03 }, { kind: 'latch' }, { kind: 'go', x: drawer.handle.x, y: drawer.handle.y + 0.03, z: drawer.handle.z + 0.20, tol: 0.03 }, { kind: 'wait', ticks: 20 }, { kind: 'unlatch' })
            return 'open-drawer'
        }
        if (id === 'door') {
            // #12059: the 44-tick hold keeps the latch on while the hinge
            // ramp (5%/tick toward −1.45) passes the −1.1 open-detent —
            // releasing earlier springs the door shut behind the hand.
            queue.push({ kind: 'go', x: cabinet.handle.x, y: cabinet.handle.y + 0.09, z: cabinet.handle.z + 0.04, tol: 0.02 }, { kind: 'lower', to: cabinet.handle.y + 0.02 }, { kind: 'latch' }, { kind: 'go', x: cabinet.handle.x + 0.06, y: cabinet.handle.y + 0.02, z: cabinet.handle.z + 0.30, tol: 0.03 }, { kind: 'wait', ticks: 44 }, { kind: 'unlatch' })
            return 'open-door'
        }
        if (point) queue.push({ kind: 'go', x: point[0], y: Math.max(point[1] + 0.08, BENCH_TOP + 0.10), z: point[2], tol: 0.02 })
        return 'move'
    }

    const runQueue = () => {
        // #12059: FIFO. Sequences are pushed chronologically (go → lower →
        // grab/latch/drop); the old tail-read ran every sequence BACKWARDS —
        // grab fired at home into the void, lower popped on its command tick,
        // and the arm ended up hovering over the prop with the gripper shut
        // on nothing. One tap could never land a grab; a tap-only run timed
        // out at score 0 (the phone's primary input could not win at all).
        const step = queue[0]
        if (!step) return
        if (step.kind === 'go') {
            // #12059: mirror the autopilot's drive phases instead of a
            // one-shot setTarget. Its lift phases are a gain-8 P-loop on
            // hand y (pad.b + clampv((hand − ty) × 8)) and its drive
            // phases a gain-5 P-loop on hand xz; arm.drive integrates at
            // 0.42 m/s. An open-loop reference sags ~40 mm short at full
            // extension (gravity on the saturated servo chain — measured:
            // hand stalled at (0.03, 1.26, 0.27) vs target (0.061, 1.32,
            // 0.249), 12/12 seeds). But running BOTH loops at once orbits
            // (servo lag + phase shift = limit cycle: hand y swung
            // 1.11→1.28→1.05 over 80 ticks, measured) — the autopilot
            // never orbits because its phases are SEQUENTIAL. So: altitude
            // ticks until |dy| settles, then horizontal ticks; y sticks
            // when the xz loop runs and vice versa. graspPoint() is an
            // ARRAY — the original gp.x/.y/.z read undefined and no go step
            // ever popped.
            step.t = (step.t || 0) + 1
            const gp = arm.graspPoint()
            const dy = step.y - gp[1]
            const dxz = Math.hypot(gp[0] - step.x, gp[2] - step.z)
            // Carry legs (yTol set = a flyY leg) pop on xz ONLY: a sagging
            // payload hand grows dy mid-leg, and a y-gated pop then either
            // never fires (band 0.08: deadlocked 12/12 seeds) or — loose
            // enough to fire (band 0.18) — starts the xz phase at hand
            // 1.14, where the hung crate (120 mm below the palm) sweeps the
            // drawer rim and wedges (measured: crateIn fired t=102 with the
            // hand frozen at 1.084, queue stuck 3 deep, seed 6). Precision
            // legs keep the per-axis pop — the 0.06 latch radius needs y
            // authority too.
            const carry = step.yTol !== undefined
            // #12059: in forceXz mode the y demand is delegated to lower —
            // pop on xz alone (the stall case below proves y is unreachable).
            const arrived = dxz < step.tol && (carry || step.forceXz || Math.abs(dy) < step.tol)
            // Altitude gate: 0.07 for carry legs — the autopilot's own lift
            // gate (TRANSIT 1.34, condition hand > 1.25), payload-proven on
            // every seed; the payload clears every rim at that altitude.
            // Precision legs gate at their tol — there the mode switch and
            // the pop band are the same number (measured working: the
            // drawer/door latch legs converge under it).
            const gate = carry ? 0.07 : step.tol
            if (arrived || step.t > 320) {
                // arrives; 320 ticks (~5 s) is past any legitimate leg. Pop
                // anyway — lower/drop or the latch judges the real position;
                // a missed latch aborts the sequence, a dropped payload
                // lands where the hand is. Snap the reference back to the
                // exact point: the P-loop pushes target ahead of the lagging
                // hand (measured: target 36 mm past the point at pop), and
                // the next step freezes that reference — the hand would drift
                // off the work point during a lift-only lower.
                arm.target.x = step.x
                arm.target.y = step.y
                arm.target.z = step.z
                queue.shift()
            } else if (Math.abs(dy) >= gate && !step.forceXz && (!carry || step.t <= 88)) {
                // #12059 (carry-lift window): the autopilot's lift phases are
                // BUDGETED — L() times out at 88 ticks and ADVANCES even when
                // hand > 1.25 never clears (payload sag) — and its drive
                // phases are pure xz with no altitude recheck. A carry leg
                // that keeps demanding altitude forever starves horizontal
                // travel: the payload hand sags 0.07-0.10 below flyY at
                // saturation, so |dy| >= gate never clears, the xz P-loop runs
                // at ~10-30% duty, and every canIn leg pops on the 320 budget
                // with the hand 0.12-0.44 off (measured seed 0: pops at
                // t=321/642/963, can dropped at x=-0.44 — 5 cm outside the
                // interior [-0.39, -0.13]; seeds 1-7/9-11 passed on
                // short-travel luck only). After the 88-tick window the leg
                // runs the autopilot's D() shape: target.y frozen at the cap,
                // the servo keeps pulling the hand up while xz travels.
                // Altitude tick: lift P-loop only (autopilot L() shape).
                // #12059: cap the commanded target at step.y ± 0.05 — the
                // P-loop integrates target ahead of the lagging hand, and a
                // long dy run (0.11+ at the latch approaches) sent target to
                // the envelope ceiling (1.32) while the hand sat 0.22 below,
                // chattering on the gate until the budget pop (measured:
                // seeds 2/5, hand trapped under the run). Capped, the hand
                // converges on the commanded point (sag ~0.03 < cap).
                // #12059 (stall escape): the cap fixes the ceiling-pin but
                // not the tray-pose deadlock — from the post-crateIn pose
                // (hand 1.086, target 1.092+) the hand creeps up at
                // 0.00003/tick, dy sticks above the gate, xz never runs and
                // the 320 budget pops the hand 0.45 off the handle (measured
                // seed 0: MIN latch distance 0.103, 3 mm outside the radius,
                // forever). After 60 ticks with <5 mm of rise, latch into
                // xz mode: the autopilot's own shape after crateIn — slide
                // HORIZONTALLY at the current altitude, let lower() take the
                // y demand (gravity assists descent). Carry legs get the
                // 88-tick lift window above instead of this escape: at
                // saturation their xz demand is reachable (the stall here is
                // an unreachable-y artifact), and sliding at the sagged
                // altitude is what the autopilot's timed-out lifts do.
                if (!carry) {
                    step.win = step.win || { t: step.t, y: gp[1] }
                    if (step.t - step.win.t >= 60) {
                        if (Math.abs(gp[1] - step.win.y) < 0.005) step.forceXz = true
                        step.win = { t: step.t, y: gp[1] }
                    }
                }
                arm.drive({ b: true, y: clampv(-dy * 8) })
                if (dy > 0) arm.target.y = Math.min(arm.target.y, step.y + 0.05)
                else arm.target.y = Math.max(arm.target.y, step.y - 0.05)
            } else {
                // Horizontal tick: xz P-loop only (autopilot D() shape) —
                // no y recheck: the autopilot's carry phases never re-test
                // altitude, and re-testing chatter-locks a sagging payload
                // hand in altitude mode forever.
                arm.drive({ x: clampv((step.x - gp[0]) * 5), y: clampv(-(step.z - gp[2]) * 5) })
            }
        } else if (step.kind === 'lower') {
            // #12059: lift-only descent (autopilot lowerCrate/lowerCan shape
            // — pad.b, gain 8; target.x/z stay frozen so the hand holds the
            // xz the go step converged). The old version held xz to
            // arm.target — the orbit-pushed accumulator — which dragged the
            // hand 78 mm off the drawer handle and failed the 0.06 latch.
            // The pop waits for the HAND, not the command: the old
            // setTarget popped on its own command tick and grab fired at
            // hover height (0.10 up, at the very edge of the 0.11 radius).
            // The 160-tick budget is the wedge escape (same reason as the
            // go step's): a payload caught on a rim stops the descent dead.
            step.t = (step.t || 0) + 1
            const gp = arm.graspPoint()
            arm.drive({ b: true, y: clampv((gp[1] - step.to) * 8) })
            if (gp[1] <= step.to + 0.01 || step.t > 160) {
                // #12059: freeze the commanded pose at the hand — the
                // relative drive leaves target below the hand, and the next
                // step (or an idle queue between macros) inheriting that
                // reference sinks the hand under the payload's weight: the
                // welded crate drags into the bench, the grind monitor sheds
                // the weld, the prop lands short (measured: seeds 0-5).
                arm.holdHere()
                queue.shift()
            }
        } else if (step.kind === 'lift') {
            // #12059: lift-only ascent — the mirror of 'lower' (same drive
            // shape; pops on the HAND reaching step.to from below, budget is
            // the same wedge escape). The grab macro ends here so the welded
            // prop clears the bench BEFORE the player's next tap: at the press
            // depth the prop's bottom touches the bench, and the post-grab
            // payload-sag transient (0.075 deep, converging — measured)
            // presses it in; the solver holds it back, devS crosses SLIP_GRIND
            // (0.02) at ~31 ticks and sheds the weld — a silent half-second
            // fuse that drops the prop the moment the player pauses before
            // tapping the place target. Clear of the bench the same transient
            // moves through air (devS stays at noise: 0.008 vs 0.024 embedded,
            // measured) and the weld holds indefinitely. holdHere on pop
            // freezes the pose for the idle queue, same as 'lower'.
            step.t = (step.t || 0) + 1
            const gp = arm.graspPoint()
            arm.drive({ b: true, y: clampv((gp[1] - step.to) * 8) })
            if (gp[1] >= step.to - 0.01 || step.t > 160) {
                arm.holdHere()
                queue.shift()
            }
        } else if (step.kind === 'grab') {
            // #12059: mirror the autopilot's press phase — press at the OPEN
            // gap (its grabCrate/grabCan press with the gripper untouched;
            // the force-closure gate is mass/friction-based, arm.js
            // forceClosureFor, so a pre-closed gap changes nothing) and let
            // the servo settle a few ticks before judging. The old
            // close-then-press was unproven code on an unproven path.
            // #12059 (window): prop guard + 100t window. The go step's
            // budget pop can leave the hand 0.17 off the prop (seed 4: the
            // 30t window expired while the hand was still charging); a
            // guard-less pressA() during the charge would latch onto
            // whatever it brushes — the crate in the open drawer sits
            // exactly at the 0.11 tryGrab radius from the grab lane. Press
            // only within 0.11 of the INTENDED prop; poll until the window
            // closes. A miss leaves the hand hovering — the next tap on the
            // prop re-runs the macro (tap-level retry, the autopilot's
            // shape at one level up).
            step.t = (step.t || 0) + 1
            const gp = arm.graspPoint()
            const p = step.prop
            const near = p && Math.hypot(gp[0] - p.position.x, gp[1] - p.position.y, gp[2] - p.position.z) < 0.11
            if (near && pressA()) queue.shift()
            else if (step.t >= 100) queue.shift()
        } else if (step.kind === 'drop') {
            arm.setGapTarget(true)
            // #12059: press when the hand carries anything — the old
            // `arm.lock`-only check never fired for a welded crate/can, so
            // carry-and-drop taps opened the gripper on nothing.
            if (arm.held || arm.lock) pressA()
            queue.shift()
        } else if (step.kind === 'latch') {
            // #12059: settle window — the go step's budget pop can leave the
            // hand mid-orbit around the work point (underdamped charge,
            // ±0.11 measured, seed 5): a one-shot latch judges a bad phase
            // and aborts the macro. Poll every tick instead — the hand
            // passes back through the latch radius within an orbit period.
            // latchHandle() is side-effect-free on failure. A miss after the
            // window still aborts the tail (the go-back/unlatch would drag
            // an empty hand through the air).
            step.t = (step.t || 0) + 1
            if (latchHandle()) queue.shift()
            else if (step.t > 160) queue.length = 0
        } else if (step.kind === 'unlatch') {
            if (latchNote === 'door') cabinet.setHeld(false)
            arm.drop()
            latchNote = null
            queue.shift()
        } else if (step.kind === 'wait') {
            // #12059: hold the latch N ticks. The open macros' work is
            // time-coupled to the latch: the drawer rail drags at 0.006/tick
            // (17 ticks to full travel, 9 past the 0.05 open threshold) and
            // the door hinge ramps 5%/tick toward −1.45 (28 ticks past the
            // −1.1 open-detent). Releasing before those counts leaves the
            // fixture short of open — the go-pull arrival time is servo-
            // dependent, so the hold is explicit, not hoped for.
            step.t = (step.t || 0) + 1
            if (step.t >= step.ticks) queue.shift()
        }
    }

    const blockClose = (atZ) => (at) => {
        const span = (drawer.body.position.z - at.z) / 2
        if (span <= 0) return false
        const center = new CANNON.Vec3(drawer.body.position.x, BENCH_TOP + 0.05, at.z + span)
        const half = new CANNON.Vec3(drawer.half[0], 0.06, span + 0.005)
        for (const b of [crate, can]) {
            if (drawer.cavityContains(b.position)) continue
            const bh = b === crate ? new CANNON.Vec3(0.035, 0.035, 0.035) : new CANNON.Vec3(0.032, 0.05, 0.032)
            if (boxOverlapsBody(center, half, b, bh)) return true
        }
        void atZ
        return false
    }

    const updateGoals = () => {
        const g = (k, v, pts) => { if (!goals[k] && v) { goals[k] = true; score += pts; ev(`goal:${k}`) } }
        g('drawerOpen', drawer.open(), 50)
        g('crateIn', goals.drawerOpen && (drawer.cavityContains(crate.position) || (drawer.open() && Math.abs(crate.position.x - drawer.body.position.x) < drawer.half[0] - 0.02 && Math.abs(crate.position.z - drawer.body.position.z) < drawer.half[2] - 0.02 && crate.position.y < BENCH_TOP + 0.10)), 100)
        g('drawerClosed', goals.drawerOpen && goals.crateIn && drawer.closed(), 50)
        g('doorOpen', cabinet.open(), 50)
        g('canIn', goals.doorOpen && cabinet.interiorContains(can.position), 100)
        g('doorClosed', goals.doorOpen && goals.canIn && cabinet.closed(), 50)
        if (!done && Object.values(goals).every(Boolean)) done = true
    }

    const state = () => ({
        tick,
        score,
        done,
        seed,
        players: 1,
        hash: poseHash(tracked),
        held: arm.held,
        queue: queue.length,
        goals: { ...goals },
        methods: [...methods],
        drawerZ: drawer.amount(),
        doorA: Math.round(cabinet.angle() * 1000) / 1000,
        hand: arm.graspPoint().map((v) => Math.round(v * 1000) / 1000),
        gap: Math.round(arm.gap * 1000) / 1000,
        torque: arm.torquePct(),
        sat: arm.satCount(),
        baseStrainN: arm.baseStrainN ? arm.baseStrainN() : 0,
        baseDelta: arm.baseDelta ? arm.baseDelta() : null,
        slips,
        gripN: arm.weld ? Math.round(arm.weld.slipS * 10) / 10 : 0,
        budgetN: arm.weld ? Math.round(arm.weld.holdBudgetN * 10) / 10 : null,
        cratePos: crate.position.clone(),
        canPos: can.position.clone(),
        timeout: tick >= WIN_TICKS,
        poses: poseTrack(tracked),
    })

    const sim = {
        seed,
        world,
        mats,
        arm,
        drawer,
        cabinet,
        crate,
        can,
        get tick() { return tick },
        get done() { return done },
        tap,
        cancelQueue: () => { queue.length = 0 },
        events: EV,
        state,
        hash: () => poseHash(tracked),
        track: () => poseTrack(tracked),
        step(input = {}) {
            tick++
            const pad = input.pad || {}
            const mx = Math.abs(pad.x || 0)
            const my = Math.abs(pad.y || 0)
            if (mx > 0.2 || my > 0.2) noteMethod('stick')
            else if (pad.left || pad.right || pad.up || pad.down) noteMethod('dpad')
            if (input.tapId || input.tapPoint) tap(input.tapId || null, input.tapPoint || null)
            const a = !!pad.a
            const driving = mx > 0.02 || my > 0.02 || pad.left || pad.right || pad.up || pad.down
            if (driving && queue.length) queue.length = 0
            if (queue.length) {
                runQueue()
            } else {
                arm.drive(pad)
            }
            if (a && !prevA) pressA()
            prevA = a
            arm.update()
            if (latchNote === 'drawer') {
                const cur = drawer.amount()
                let t = arm.graspPoint()[2] - latchOff
                // Never drag harder than the hand can follow: cap the delta,
                // and refuse a blocked close (stand-clear stays honest).
                t = Math.min(cur + 0.006, t)
                if (t < cur && blockClose(cur)(drawer.rail.at(Math.max(t, drawer.rail.min)))) t = cur
                drawer.driveTo(t)
            } else if (latchNote === 'door') {
                doorRamp += (doorTarget - doorRamp) * 0.05
                cabinet.driveAngle(doorRamp)
            }
            world.step(TICK_DT)
            drawer.rail.apply([blockClose(drawer.amount())])
            cabinet.spring()
            const slipped = arm.postStep()
            if (slipped) { slips++; ev(`slip:${slipped}`) }
            updateGoals()
            return state()
        },
        snapshot() {
            return {
                tick, score, done, prevA, latchNote, latchOff, doorRamp, doorTarget, slips,
                methods: [...methods],
                goals: { ...goals },
                joints: { ...arm.joints },
                spin: { ...arm.spin },
                integ: { ...arm.integral },
                target: { ...arm.target },
                gap: arm.gap,
                gapTarget: arm.gapTarget,
                held: arm.held,
                strainN: arm.strainN,
                tn: { ...arm.torqueNow },
                sat: { ...arm.saturated },
                weld: arm.weld
                    ? {
                        id: arm.weld.body.id,
                        offset: [arm.weld.offset.x, arm.weld.offset.y, arm.weld.offset.z],
                        relQ: [arm.weld.relQ.x, arm.weld.relQ.y, arm.weld.relQ.z, arm.weld.relQ.w],
                        payloadKg: arm.weld.payloadKg,
                        holdBudgetN: arm.weld.holdBudgetN,
                        slipS: arm.weld.slipS,
                        devS: arm.weld.devS,
                    }
                    : null,
                queue: queue.map((q) => ({ ...q })),
                bodies: snapBodies().map((b) => ({
                    id: b.id,
                    p: [b.position.x, b.position.y, b.position.z],
                    q: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w],
                    v: [b.velocity.x, b.velocity.y, b.velocity.z],
                    av: [b.angularVelocity.x, b.angularVelocity.y, b.angularVelocity.z],
                    sleep: b.sleepState,
                })),
            }
        },
        restore(s) {
            tick = s.tick; score = s.score; done = s.done; prevA = s.prevA; latchNote = s.latchNote
            latchOff = s.latchOff; doorRamp = s.doorRamp; doorTarget = s.doorTarget; slips = s.slips || 0
            methods.length = 0; methods.push(...s.methods)
            Object.assign(goals, s.goals)
            Object.assign(arm.joints, s.joints)
            if (arm._yawRebase) arm._yawRebase() // continuous-yaw accumulator re-syncs to the restored pose
            Object.assign(arm.spin, s.spin || { yaw: 0, phi1: 0, phi2: 0, gamw: 0 })
            Object.assign(arm.integral, s.integ || { yaw: 0, phi1: 0, phi2: 0, gamw: 0 })
            Object.assign(arm.target, s.target)
            arm.gap = s.gap; arm.gapTarget = s.gapTarget; arm.held = s.held
            arm.strainN = s.strainN || 0
            if (s.tn) { Object.assign(arm.torqueNow, s.tn); Object.assign(arm.saturated, s.sat || {}) }
            arm.weld = null
            queue.length = 0; queue.push(...s.queue.map((q) => ({ ...q })))
            for (const bs of s.bodies) {
                const b = world.getBodyById(bs.id)
                if (!b) continue
                b.position.set(...bs.p)
                b.quaternion.set(...bs.q)
                b.velocity.set(...bs.v)
                b.angularVelocity.set(...bs.av)
                b.updateMassProperties()
                // updateMassProperties recomputes raw box inertia — re-apply
                // the joint's reflected rotor floor or the restored chain is a
                // different (unstable) mechanism than the snapshotted one.
                if (b.kitInertiaFloors) applyInertiaFloors(b)
                b.updateBoundingRadius()
                b.aabbNeedsUpdate = true
                if (bs.sleep === 2) { b.sleepState = 2; b.sleepTicker = 0 } else b.wakeUp()
            }
            if (s.weld) {
                const b = world.getBodyById(s.weld.id)
                if (b) {
                    const q = new CANNON.Quaternion(...s.weld.relQ)
                    arm.weld = {
                        body: b,
                        offset: new CANNON.Vec3(...s.weld.offset),
                        relQ: q,
                        payloadKg: s.weld.payloadKg,
                        holdBudgetN: s.weld.holdBudgetN,
                        slipS: s.weld.slipS,
                        devS: s.weld.devS || 0,
                        cmdP: new CANNON.Vec3(b.position.x, b.position.y, b.position.z),
                        prevP: new CANNON.Vec3(b.position.x, b.position.y, b.position.z),
                        prevWp: new CANNON.Vec3(b.position.x, b.position.y, b.position.z),
                        prevWpOld: new CANNON.Vec3(b.position.x, b.position.y, b.position.z),

                        prevD: { x: 0, y: 0, z: 0 },
                    }
                }
            }
            return state()
        },
    }
    return sim
}

// --- autopilot ---------------------------------------------------------------
// Drives ONLY pads (never sim internals) — the attract demo and the harness
// win-proof share it. Waypoint phases loop-until-arrived with timeouts, so a
// shifted-seed scene still completes.

const clampv = (v) => Math.max(-1, Math.min(1, v))

export function createAutopilot(sim) {
    const st = () => sim.state()

    const D = (name, x, z, cond, timeout, opts = {}) => ({ name, kind: 'drive', x, z, cond, timeout, t: 0, ...opts })
    const L = (name, y, cond, timeout) => ({ name, kind: 'lift', y, cond, timeout, t: 0 })
    const S = (name, dir, cond, timeout, retry) => ({ name, kind: 'stick', dir, cond, timeout, t: 0, retry })
    const P = (name, cond, timeout, retry) => ({ name, kind: 'press', cond, timeout, t: 0, retry })
    const W = (name, ticks, cond = () => false, retry) => ({ name, kind: 'wait', ticks, t: 0, cond, retry })

    // (Transit rationale lives with the hoisted TRANSIT constant, #12059.)
    const dh = () => sim.drawer.handlePos()
    const ch = () => sim.cabinet.handlePos()

    const phases = [
        W('settle', 88),
        L('lift0', 1.07, () => st().hand[1] > 1.06, 88),
        D('toHandle', () => dh().x, () => dh().z - 0.02, () => Math.hypot(st().hand[0] - dh().x, st().hand[2] - (dh().z - 0.02)) < 0.03, 484),
        L('lowerHandle', () => dh().y + 0.045, () => st().hand[1] < dh().y + 0.055, 88),
        P('latchDrawer', () => st().held === 'drawer', 26),
        S('pull', -1, () => st().goals.drawerOpen, 528),
        P('releaseHandle', () => st().held === null, 26),
        L('lift1', TRANSIT, () => st().hand[1] > 1.25, 88),
        D('toCrate', () => sim.crate.position.x, () => sim.crate.position.z, () => Math.abs(st().hand[0] - sim.crate.position.x) < 0.025 && Math.abs(st().hand[2] - sim.crate.position.z) < 0.025, 528),
        L('lowerCrate', () => sim.crate.position.y + 0.085, () => st().hand[1] < sim.crate.position.y + 0.10, 88),
        P('grabCrate', () => st().held === 'crate', 26),
        L('lift2', TRANSIT, () => st().hand[1] > 1.25, 88),
        D('toDrawer', () => sim.drawer.body.position.x, () => sim.drawer.body.position.z, () => Math.abs(st().hand[0] - sim.drawer.body.position.x) < 0.05 && Math.abs(st().hand[2] - sim.drawer.body.position.z) < 0.05, 528),
        L('lowerIn', 1.005, () => st().hand[1] < 1.015, 88),
        P('dropCrate', () => st().held === null, 26),
        L('lift3', TRANSIT, () => st().hand[1] > 1.25 || st().goals.crateIn, 88),
        D('overCavity', () => sim.drawer.body.position.x, () => sim.drawer.body.position.z - 0.02, () => st().goals.crateIn || (Math.abs(st().hand[0] - sim.drawer.body.position.x) < 0.05 && Math.abs(st().hand[2] - (sim.drawer.body.position.z - 0.02)) < 0.05), 400),
        L('settleDrop', 1.02, () => st().goals.crateIn || st().hand[1] < 1.03, 60),
        D('toHandle2', () => dh().x, () => dh().z + 0.02, () => Math.abs(st().hand[0] - dh().x) < 0.03 && Math.abs(st().hand[2] - (dh().z + 0.02)) < 0.03, 352),
        L('lowerHandle2', () => dh().y + 0.03, () => st().hand[1] < dh().y + 0.04, 88),
        P('reLatch', () => st().held === 'drawer', 26),
        S('pushIn', 1, () => st().goals.drawerClosed, 704),
        P('releaseHandle2', () => st().held === null, 26),
        L('lift4', TRANSIT, () => st().hand[1] > 1.25, 88),
        D('toDoor', () => ch().x, () => ch().z + 0.04, () => Math.hypot(st().hand[0] - ch().x, st().hand[2] - (ch().z + 0.04)) < 0.04, 528),
        L('lowerDoor', () => ch().y + 0.03, () => st().hand[1] < ch().y + 0.045, 88),
        P('latchDoor', () => st().held === 'door', 26, 'toDoor'),
        S('pullDoor', -1, () => st().goals.doorOpen, 572, 'toDoor'),
        P('releaseDoor', () => st().held === null, 26),
        L('lift5', TRANSIT, () => st().hand[1] > 1.25, 88),
        L('retreatCan', TRANSIT + 0.04, () => st().hand[1] > 1.29, 66),
        D('toCan', () => sim.can.position.x, () => sim.can.position.z, () => Math.abs(st().hand[0] - sim.can.position.x) < 0.025 && Math.abs(st().hand[2] - sim.can.position.z) < 0.025, 528),
        // +0.10 clearance: palm bottom sits 65 mm above the can rim, so any
        // servo error at touch-down still misses the rim. At +0.085 a 20 mm
        // x-error clipped the rim, toppled the can — and a lying can is
        // ungraspable from above (palm bottoms out on the bench first).
        L('lowerCan', () => sim.can.position.y + 0.09, () => st().hand[1] < sim.can.position.y + 0.105, 150),
        P('grabCan', () => st().held === 'can', 48, 'retreatCan'),
        L('lift6', TRANSIT, () => st().hand[1] > 1.25, 88),
        // Three-leg cabinet route (#1570; replaced the old single straight
        // transit, which dragged the can through the column∧cabinet V-groove —
        // seeds 3/10 wedged it against column+cabinet+drawer, measured live
        // contacts on all three — and a z=0.12 front pass, which plowed the
        // panel's swing zone and slammed the OPEN door shut mid-carry: at
        // -1.42 rad the panel stands along z -0.074..+0.147 at x -0.13..-0.17,
        // and the world can-grasp offset rotates with the hand (yaw flips
        // +1.2 at the pick to -1.4 at the doorway), so no single hand-offset
        // constant aims the can at both ends.
        // Leg 1 lifts out FORWARD at the pocket (z 0.26 clears door tip+rim
        // 0.175 with servo lag). Leg 2 crosses the panel x-span at that safe
        // z, exiting the moment the can's right face is left of the panel's
        // whole span. Leg 3 pushes straight back through the open doorway at
        // x=-0.26 — left of the panel, left of the drawer edge, clear of the
        // groove; can targets carry the freeze-at-boundary offset.
        D('toFront', () => st().hand[0], () => 0.26 - (canOff ? canOff.z : 0.05),
            () => sim.can.position.z > 0.20, 220),
        D('toSide', () => -0.26 - (canOff ? canOff.x : 0.03), () => 0.26 - (canOff ? canOff.z : 0.05),
            () => sim.can.position.x < -0.20 && sim.can.position.z > 0.15, 330),
        D('toDoorway', () => -0.26 - (canOff ? canOff.x : 0.03), () => -0.225 - (canOff ? canOff.z : 0.05),
            () => Math.abs(sim.can.position.x + 0.26) < 0.06 && Math.abs(sim.can.position.z + 0.225) < 0.06, 396),
        L('lowerCanIn', 1.045, () => st().hand[1] < 1.055, 88),
        P('dropCan', () => st().held === null, 26),
        L('lift7', TRANSIT + 0.02, () => st().hand[1] > 1.27, 88),
        L('retreat', TRANSIT + 0.04, () => st().hand[1] > 1.29, 66),
        D('toHandleDoor', () => ch().x, () => ch().z + 0.04, () => Math.hypot(st().hand[0] - ch().x, st().hand[2] - (ch().z + 0.04)) < 0.045, 484),
        L('lowerHandleDoor', () => ch().y + 0.03, () => st().hand[1] < ch().y + 0.045, 88),
        P('latchDoorClose', () => st().held === 'door', 26, 'retreat'),
        W('doorShut', 90, () => st().goals.doorClosed, 'retreat'),
        P('releaseDoorClose', () => st().held === null, 26),
        W('tidy', 66),
    ]

    const phaseIdx = {}
    phases.forEach((p, i) => { phaseIdx[p.name] = i })
    const MAX_RETRY = 3

    let idx = 0
    let pressT = 0
    let lastA = false
    // Carry offset (can pose minus grasp point, world axes) re-measured at
    // each phase boundary while the can is held and FROZEN inside a phase.
    // The weld is rigid, so the offset is exact at the boundary pose; it
    // rotates with the hand between poses (pick yaw +1.2 vs doorway yaw -1.4),
    // which is why a grab-time constant mis-aimed the doorway by ~90 mm. A
    // per-tick live compensation became a servo feedback loop (old note) —
    // boundary freezing keeps the aim honest without closing the loop.
    let canOff = null
    let canOffPhase = -1

    const driver = function autopilot() {
        const pad = { x: 0, y: 0, b: false, a: false }
        if (pressT > 0) { pressT--; pad.a = true; return pad }
        const snap = st()
        if (snap.done || snap.timeout) return pad
        while (idx < phases.length) {
            const ph = phases[idx]
            ph.t++
            const condOk = !!(ph.cond && ph.cond())
            const timed = ph.t > ph.timeout
            // Bounded retry: a timed-out latch/grab re-runs its approach
            // (a missed grab used to cascade — the linear script then closed
            // the door on an empty cabinet and burned the clock).
            const exhausted = ph.retry && (ph.retries || 0) >= MAX_RETRY
            if ((timed || (ph.kind === 'wait' && ph.t >= ph.ticks && ph.retry)) && !condOk && ph.retry && !exhausted) {
                ph.retries = (ph.retries || 0) + 1
                const target = phases[phaseIdx[ph.retry]]
                target.t = 0
                target.dw = 0
                idx = phaseIdx[ph.retry]
                continue
            }
            const arrived = condOk || timed
            if (ph.kind === 'wait') {
                if (arrived || ph.t >= ph.ticks) { idx++; continue }
                return pad
            }
            if (arrived) {
                // Dwell: keep nudging toward the target after arrival so the
                // servo actually lands ON it before the next phase (plane-
                // tolerance + press-offset stacked up and starved the 3D latch
                // gates — the door latch never fired). Stage 4a: a rigid chain
                // settles in ~30 ticks where the kinematic arm landed in ~8,
                // so presses fired at 8-tick dwell grabbed 30 mm high (canIn
                // misses on seeds 3/10). 20 ticks + servo-quiet arrivals.
                if (ph.kind === 'drive' || ph.kind === 'lift') {
                    if ((ph.dw || 0) < 8) { ph.dw = (ph.dw || 0) + 1 }
                    else { idx++; continue }
                } else { idx++; continue }
            }
            if (ph.kind === 'lift') {
                const ty = typeof ph.y === 'function' ? ph.y() : ph.y
                pad.b = true
                pad.y = clampv((st().hand[1] - ty) * 8)
                return pad
            }
            if (ph.kind === 'drive') {
                if (snap.held === 'can' && canOffPhase !== idx) {
                    canOff = { x: snap.canPos.x - snap.hand[0], z: snap.canPos.z - snap.hand[2] }
                    canOffPhase = idx
                }
                const tx = typeof ph.x === 'function' ? ph.x() : ph.x
                const tz = typeof ph.z === 'function' ? ph.z() : ph.z
                pad.x = clampv((tx - st().hand[0]) * 5)
                pad.y = clampv(-(tz - st().hand[2]) * 5)
                return pad
            }
            if (ph.kind === 'stick') {
                pad.y = ph.dir
                return pad
            }
            if (ph.kind === 'press') {
                if (pressT === 0 && lastA) { lastA = false; return pad } // release tick → rising edge re-arms
                pressT = 6
                if (condOk || (timed && (!ph.retry || exhausted))) idx++
                pad.a = true
                lastA = true
                return pad
            }
            idx++
        }
        return pad
    }
    driver.phaseInfo = () => (idx < phases.length ? `${phases[idx].name}:${phases[idx].t}` : 'done')
    return driver
}

export const KIT_VERSION = 'stage4a'
