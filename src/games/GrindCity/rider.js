// GRIND CITY — rider.js (#4315): the real skater.
// Kenney Mini Skate (CC0) rides the rig: a real 7-joint GLB body whose clips
// (skate / skate-stand / skate-air / skate-grab / crouch / jump / die / idle)
// are sampled per frame, with poseSkater's wind-blended channels composed onto
// the bones as offsets, and every bone slerping toward its target so nothing
// ever snaps. The board under it is real too — a concave, kicked, gripped
// deck with metal trucks and wheels that spin with speed — authored
// procedurally inside the existing deck group so the shop paint contract
// (applyDeck / applyWear on rig.mats) and grindcheck's wheel-spin law hold.
// The primitive rig stays the fallback until the GLB lands (SSX #548 pattern):
// until rig.hero is set, art.js poses the boxes exactly as before.
import * as THREE from 'three'
import { GEAR } from './shop.js'   // #8592 — the deck group reads the ladder's shapes; the paint-watch couples them to the shop's paint at render time
import { riderLook } from './riders.js'   // #12293 — the persona's four hues; the stance math never reads them

// #4359 item 5 — two bodies from Mini Skate ride the park: the player keeps
// the boy, the ghost (the park's own record, the rival on the mini-map) wears
// his sister. Same pack, same skeleton — every pose law below is body-agnostic;
// exported so grindcheck can pin the URL wiring without a browser.
export function modelUrlFor(ghost) {
    return `${(import.meta.env && import.meta.env.BASE_URL) || '/'}models/characters/${ghost ? 'skater-girl' : 'skater-boy'}.glb`
}

// Kenney unit → rig scale: the pack stands 0.773 m; the park's skater reads
// ~1.05 m over the deck (head + cap on the primitive rig).
const RIDER_SCALE = 1.36
// #7715 item 1 — the PROPORTION pass at chase distance. The pack is authored
// chunky (the scout's "blocky toy"): stubby limbs on a wide body, and the
// silhouette the player stares at for two minutes is the one at chase
// distance, where the read is size-on-screen plus shape. Stretch vertical,
// slim horizontal: the figure reads as a person, not a box. The horizontal
// plane stays uniform, so the facing and asset laws (horizontal-axis reads in
// model space, #4643/#4675) do not move; the root sits at the soles (body
// mesh y-min 0), so the stretch lifts the head and keeps the soles on the
// tape — RIDER_Y untouched. Poses, clips and the bone grammar ride the same
// group: nothing about how the rider MOVES changes, only how the body reads.
const RIDER_TALL = 1.08
const RIDER_SLIM = 0.94
// the exact per-axis inverse of the model scale — the world→model conversion
// below must divide each axis by its own factor now that the scale is not
// uniform (#7715 item 1); a uniform divideScalar would skew the grab aim.
const RIDER_INV = [1 / (RIDER_SCALE * RIDER_SLIM), 1 / (RIDER_SCALE * RIDER_TALL), 1 / (RIDER_SCALE * RIDER_SLIM)]
const RIDER_Y = 0.02                      // soles sit on the grip tape
// #7715 item 1 slice 2 — the EDGE pass at chase distance. Slice 1 stretched the
// figure but the read at ~35 px is size PLUS edge: a mid-red body on mid-grey
// concrete lost its silhouette to the background tone. The fix is an inverted
// hull — one BackSide ink shell per skinned body mesh, extruded along the
// SKINNED normal, its width linear in view depth so the rim holds ~2 px from
// the chase cam to the replay cam instead of vanishing with distance. Ink on
// every park tone; render-only (the sim, the poses and the paint contract
// never see the shells). The ghost stays uninked — its cyan glass is the
// rival's read, not the player's.
const EDGE_K = 0.0032                     // object-space rim metres per metre of view depth
const EDGE_MIN = 0.5                      // m — never collapse the rim inside the lens
function edgeInkMat() {
    const m = new THREE.MeshBasicMaterial({ color: 0x171310, side: THREE.BackSide })
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uEdgeK = { value: EDGE_K }
        sh.vertexShader = sh.vertexShader
            .replace('void main() {', 'uniform float uEdgeK;\nvoid main() {')
            .replace('#include <skinning_vertex>', `#include <skinning_vertex>
	{
		vec4 gcEye = modelViewMatrix * vec4( transformed, 1.0 );
		transformed += normalize( objectNormal ) * ( uEdgeK * max( -gcEye.z, ${EDGE_MIN.toFixed(1)} ) );
	}`)
    }
    return m
}
// #7770 — the GEAR ink: the bone-mounted fitout (helm dome + visor, cap band,
// knee/elbow pads, shoes, socks) rides the bones as RIGID meshes, and a rigid
// meshbasic never declares objectNormal (three guards beginnormal_vertex
// behind USE_ENVMAP/USE_SKINNING), so the skinned hull above cannot compile on
// it. Same law, same constants, different anchor: extrude along the raw normal
// attribute after begin_vertex — the bone chain in modelMatrix carries the
// rim with the piece, and the width stays linear in view depth. One ink
// language across the whole figure: the head reads on the hull, not on the
// cap's own contrast (#7715 item 1 slice 2's honest residual, closed).
function gearInkMat() {
    const m = new THREE.MeshBasicMaterial({ color: 0x171310, side: THREE.BackSide })
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uEdgeK = { value: EDGE_K }
        sh.vertexShader = sh.vertexShader
            .replace('void main() {', 'uniform float uEdgeK;\nvoid main() {')
            .replace('#include <begin_vertex>', `#include <begin_vertex>
	{
		vec4 gcEye = modelViewMatrix * vec4( transformed, 1.0 );
		transformed += normalize( normal ) * ( uEdgeK * max( -gcEye.z, ${EDGE_MIN.toFixed(1)} ) );
	}`)
    }
    return m
}
// #4643 — the pack authors its skaters FACING +Z, pinned from the GLBs
// themselves (grindcheck's asset law): the boy's cap brim protrudes to
// z +0.274 — beyond the head's own ±0.227 width — and the girl's ponytail
// trails at z −0.323; both head bones sit at z +0.026, in front of the spine.
// A +90° yaw makes model +Z the ride direction (the rig's nose is +x, and
// poseSkater's g.rotation.y = −heading puts rig +x along velocity). The old
// −π/2 yaw faced the boy backwards — Jon saw it (#4643). With the corrected
// yaw the model x/z axes read UNflipped from a +Z-facing authoring, so FACE
// folds the authored offsets coherent with the grammar's own space:
// OFFS is authored “+Z forward, +x left” (composeHeroTargets header) and the
// raw constants now live in that space.
export const RIDER_YAW = Math.PI / 2
export const MODEL_FORWARD = [0, 0, 1]      // the brim side, per the asset law
export const FACE = 1

// Per-state clip picks (pure — grindcheck pins every one).
export function clipForState(s) {
    if (s.phase === 'tumble') return 'die'
    if (s.air) return s.airTrick && s.airTrick.grab ? 'skate-grab' : 'skate-air'
    if (s.stall) return 'crouch'
    if (s.grind || s.manual) return 'skate'
    if ((s.speed || 0) > 1.2) return 'skate'
    return 'skate-stand'
}

// Channel → bone offsets (radians / metres, model space, +Z forward, +x left).
// C = [deckTilt, deckRoll, crouch, lean, armRx0, armRx1, armRz0, armRz1] (the
// wind-blended D), plus twist (spin look-over) and reach (which hands hold the
// deck: 1 lead, 2 trail, 3 both — same bitmask poseSkater already owns).
// The multipliers are the pose GRAMMAR: crouch folds the torso over the knees,
// spread swings the balance arms wide, swing pitches the reaching arm along the
// deck line, twist turns shoulders and head into a spin's look-over.
export const OFFS = {
    rootDropPerCrouch: 0.085,           // hip compression (metres, model units)
    legCrouch: -0.55,                  // knees drive forward as the crouch deepens
    legSpreadKeep: 0.30,               // share of the stance splay kept under crouch
    torsoCrouch: 0.50,                // fold at the waist
    torsoLean: 1.15,                  // grab arch / manual lean (raw D[3])
    headSpot: -0.22,                  // chin up while folded
    torsoTwist: 0.52,
    headTwist: 0.42,
    airTuck: -0.16,                   // knees lift a touch more in the air
    armSpread: 0.58,                  // rz → abduction
    armPitch: 0.62,                   // rx → along-deck swing
    reachOut: 1.30,                   // a grabbing arm goes over the rail edge
    reachSwing: 0.55,
    breathY: 0.0045,                  // idle life on the gate
    breathYaw: 0.028,
    // #4359 — landing squash the crouch grammar alone doesn't buy: sq is the
    // landSquash depth already inside channel D[2], but on the GLB that reads
    // as ordinary crouch (the primitive legs scale; bones don't). These ride
    // ON TOP, proportional to sq alone, so a hard landing compresses harder
    // than a held crouch at the same total depth.
    sqDrop: 0.06,                     // hips driven deeper by the impact
    sqKnee: -0.45,                    // knees bend harder (same sign as legCrouch)
    sqFold: 0.35,                     // torso folds over the impact
    // #4359 — the push-kick leg: the pack's walk clips fight the welded
    // stance, so the PUSH verb gets an authored kick instead — trail leg
    // swings forward (raw sign opposes legCrouch: toe out front, near the
    // ground on the forward half of the stroke), cadence on the clock.
    kickHip: 0.85,
    kickDrop: 0.03,
    kickCad: 8.5,
    // #4675 — the stance is ANATOMICAL, not a grammar mirror: real switch is
    // left-foot-forward with the hips open, while the old flip only swapped the
    // lead-arm/kick-leg assignment over square feet. The lead-side foot rides
    // forward along the ride line, the trail foot back, and the torso holds a
    // few degrees of open hip yaw the whole time it rolls (twist rides on top).
    stanceStagger: 0.05,                // m, model +Z: front foot fore, back foot aft
    stanceOpen: 0.12,                  // rad of standing torso yaw, sign flips with the stance
    // #8812 — the landing carries the impact OUT of the body: past recSq the
    // squash earns a recovery beat (a stagger-step — the torso folds deeper
    // over the catch, the balance arms swing wide, the lead foot steps) that
    // fades with the squash before the roll resumes. A clean landing (sq at
    // or under the threshold) earns nothing — earned-quiet, the house law.
    recSq: 0.15,                      // landSquash depth where the beat arms (≈ |vy| 5.0)
    recSpan: 0.15,                    // arm → full beat (sq 0.30 = |vy| 8.5, the law's cap)
    recFold: 0.30,                    // extra torso fold over the catch
    recArm: 0.55,                     // balance arms swing wider
    recStep: 0.09,                    // m, model +Z: the lead foot steps forward
}

// #8812 — the recovery-beat law: dead at or under the pinned threshold,
// ramping to full at the cap, never negative. Pure — grindcheck pins the law
// and the pose it buys on the bones.
export function recBeat(sq) {
    const k = isFinite(sq) ? sq : 0
    if (k <= OFFS.recSq) return 0
    return Math.min(1, (k - OFFS.recSq) / OFFS.recSpan)
}

const CLIP_CYCLE = { skate: 0.5166, idle: 1.3333 }

const tmpQ = new THREE.Quaternion()
const tmpE = new THREE.Euler()
const tmpP = new THREE.Vector3()
const tmpQ2 = new THREE.Quaternion()
const tmpQ3 = new THREE.Quaternion()
const tmpE2 = new THREE.Euler()

// #4359 weldBoots (item 1, the SSX pattern): the deck's own top-surface
// attitude from the wind channels — tilt D[0] and roll D[1]. The flip rides
// deck.rotation.y outside the wind array, so a mid-flip board can never drag
// the feet. Returned in MODEL space: the hero model hangs off rig.g with a
// RIDER_YAW twist the deck doesn't carry, so rig-space attitude is conjugated
// by the yaw (an axis mapping — since #4643's yaw +π/2, roll about rig +z
// lands on model −x, tilt about rig +x on model +z). The shoe meshes slerp to
// this every frame in heroPoseFn, pinning soles onto the grip tape through
// grinds, manuals and grabs — and through the crouch, whose knee pitch the
// bake used to carry into the feet.
const Q_YAW = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), RIDER_YAW)
export function weldBoots(D) {
    tmpE2.set(D[0], 0, D[1])
    tmpQ2.setFromEuler(tmpE2)
    tmpQ3.copy(Q_YAW).invert()
    tmpQ2.premultiply(tmpQ3).multiply(Q_YAW)
    return [tmpQ2.x, tmpQ2.y, tmpQ2.z, tmpQ2.w]
}

// ── #4359 (item 2): the grab hand finds the deck edge ────────────────────
// SSX solved the grab arm with 2-bone FABRIK in roll space. This pack has no
// elbow — the arm is ONE bone, bound T-pose, tip 0.135 out in bone-local ±x
// (measured off skater-boy.glb) — so the adaptation is FABRIK's backward
// reach at a single joint: place the grip point on the deck's edge, aim the
// bone at it, and clamp the correction so the slice-10 grammar still shows.
// The grip point rides the deck's own attitude (tilt D[0], flip, roll D[1]),
// so through a kickflip the rail spins away from the static reachOut swing
// and the fingers chase it. Positions: rig space ↔ model space conjugates
// RIDER_YAW/RIDER_SCALE/RIDER_Y — weldBoots established the mapping for
// attitudes; this adds the points. Pure: grindcheck drives it with fake
// bases, no GLB needed.
export const GRAB_EDGE = {
    Indy: { x: -0.18, far: false },          // reach back toward the tail, near rail
    Nosegrab: { x: 0.26, far: false },      // the nose rail, front hand
    Melon: { x: -0.14, far: true },        // trail hand crosses to the far rail
    Method: { x: -0.26, far: false },      // both hands over the tail
    Feeble: { x: 0.1, far: false },         // rail grabs: reach down the deck's length
    Crooked: { x: -0.1, far: false },
}
export const GRAB_MAX_AIM = 0.9            // rad: the correction cap — grammar survives
export const GRAB_RAMP = 0.25             // s: grip tightens, nothing snaps
const GRAB_Y = 0.016                     // deck-top edge height, rig space (#7800 item 3: the street deck's top)
const DECK_EDGE_Z = 0.103               // half-width of the real deck
const TORSO_AT = [0, 0.17625, -0.02875] // torso origin in root space (GLB rest)
const ARM_AT = [0.0999, 0.1115, 0.0115] // arm origin in torso space (|x| side)
const HAND_LEN = 0.135                  // shoulder→tip along bone-local ±x (bind T-pose)
const HAND_Z = 0.0024                   // tip drift, measured

/** Aim the reaching arms' target quaternions at the deck's edge. Mutates
 *  `targets` (composeHeroTargets output); returns per-arm diagnostics
 *  { dx, dy, dz, dist, grip } in model space for the harness, or null. */
export function grabArmTargets(targets, D, reach, lead, flipRad = 0, grab = null, gripT = 0, railSide = 0) {
    const spec = grab ? GRAB_EDGE[grab] : null
    if (!spec || !reach || !targets) return null
    const grip = Math.max(0, Math.min(1, gripT / GRAB_RAMP))
    const deckQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(D[0], flipRad || 0, D[1]))
    const invYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -RIDER_YAW)
    const rootQ = targets.root && targets.root.q ? new THREE.Quaternion(targets.root.q[0], targets.root.q[1], targets.root.q[2], targets.root.q[3]) : new THREE.Quaternion()
    const rootP = targets.root && targets.root.p ? new THREE.Vector3(targets.root.p[0], targets.root.p[1], targets.root.p[2]) : new THREE.Vector3()
    const tq = targets.torso && targets.torso.q
    const torsoQ = rootQ.clone().multiply(tq ? new THREE.Quaternion(tq[0], tq[1], tq[2], tq[3]) : new THREE.Quaternion())
    const pTorso = rootP.clone().add(new THREE.Vector3(TORSO_AT[0], TORSO_AT[1], TORSO_AT[2]).applyQuaternion(rootQ))
    const names = ['arm-left', 'arm-right']
    const diag = {}
    for (let i = 0; i < 2; i++) {
        if (!(reach & (i === lead ? 1 : 2))) continue
        const at = targets[names[i]] && targets[names[i]].q
        if (!at) continue
        const side = i === 0 ? 1 : -1     // arm-left rides model +x (bind measurement)
        const pSh = pTorso.clone().add(new THREE.Vector3(side * ARM_AT[0], ARM_AT[1], ARM_AT[2]).applyQuaternion(torsoQ))
        const armWorld = torsoQ.clone().multiply(new THREE.Quaternion(at[0], at[1], at[2], at[3]))
        const pHand = pSh.clone().add(new THREE.Vector3(side * HAND_LEN, 0, HAND_Z).applyQuaternion(armWorld))
        // grip point: deck-local edge → the deck's own attitude (the flip is
        // the whole point) → model space
        // #4643: near rail = the arm's own side. The corrected yaw maps model
        // +x onto rig −z, so the side that reads “near” in rig space flipped
        // with it — the spec flips too and the reach stays body-relative.
        // #4675: on a grind the target is the SIM's rail, not the arm's own
        // edge — railSide (the rail's rider-frame side, ±1) pins the edge the
        // hand hovers over. 0 = cruising/air and pre-91 lines: byte-exact old
        // body-relative choice.
        const edgeZ = railSide ? railSide * DECK_EDGE_Z : (spec.far ? side : -side) * DECK_EDGE_Z
        const pGrab = new THREE.Vector3(spec.x, GRAB_Y, edgeZ).applyQuaternion(deckQ)
        // #7715 item 1: per-axis inverse of the (now non-uniform) model scale —
        // the world→model conversion divides x/z by RIDER_SCALE·SLIM and y by
        // RIDER_SCALE·TALL, so the grab aim stays exact under the proportion
        // pass (a uniform divide would skew it by the stretch factors).
        pGrab.sub(new THREE.Vector3(0, RIDER_Y, 0))
            .multiply(new THREE.Vector3(RIDER_INV[0], RIDER_INV[1], RIDER_INV[2]))
            .applyQuaternion(invYaw)
        const v = pGrab.clone().sub(pSh)
        const dist = v.length()
        if (dist < 1e-6) continue
        v.divideScalar(dist)
        const cur = pHand.clone().sub(pSh)
        const cl = cur.length()
        if (cl < 1e-6) continue
        cur.divideScalar(cl)
        const ang = Math.acos(Math.max(-1, Math.min(1, cur.dot(v))))
        diag[names[i]] = { dx: v.x, dy: v.y, dz: v.z, dist, grip }
        const want = ang * grip
        if (want < 1e-4) continue
        const axis = cur.clone().cross(v)
        const al = axis.length()
        if (al < 1e-6) continue
        axis.divideScalar(al)
        const qd = new THREE.Quaternion().setFromAxisAngle(axis, Math.min(want, GRAB_MAX_AIM))
        // rotate in model space, express back into the bone's local frame
        const qNew = torsoQ.clone().invert().multiply(qd).multiply(torsoQ)
            .multiply(new THREE.Quaternion(at[0], at[1], at[2], at[3]))
        targets[names[i]].q = [qNew.x, qNew.y, qNew.z, qNew.w]
    }
    return diag
}

function sampleClip(clip, time) {
    const pose = {}
    for (const tr of clip.tracks) {
        const dot = tr.name.lastIndexOf('.')
        const bone = tr.name.slice(0, dot)
        const prop = tr.name.slice(dot + 1)
        if (prop !== 'quaternion' && prop !== 'position') continue
        const v = tr.evaluate
            ? tr.evaluate(time, new Float32Array(tr.getValueSize()))
            : tr.createInterpolant(new Float32Array(tr.getValueSize())).evaluate(time)
        const e = pose[bone] || (pose[bone] = {})
        if (prop === 'position') e.p = [v[0], v[1], v[2]]
        else e.q = [v[0], v[1], v[2], v[3]]
    }
    return pose
}

// Pure target composition — grindcheck drives it with a fake sampler, so the
// pose grammar itself is provable in Node without the GLB or real THREE clips.
// #9474 — THE ROLL BREATHES: the pack's skate clip is a welded stance (two
// sessions' screenshots, seconds apart, read the SAME wide-armed frame — and
// skate and skate-stand read alike), so a cruise frame is the same frame
// forever while the air/grind/manual/stall/tumble poses all move. This is the
// stride cycle the roll was missing: a phase clock (the world clock, quickened
// by speed) drives opposing arm pitch on the balance arms, a torso bob and
// knee flex on the stride, the root riding half of the bob, and a roll of the
// weight into the carve that already leans the torso. `stride` is the AMPLITUDE
// SCALE the caller gates on grounded + speed (dead at rest, fuller at line
// speed); 0 — every old caller, every pinned law, every stand/air/grind pose —
// writes nothing and the pose stays byte-exact pre-9474.
export const ROLL_CYCLE = {
    cad: 3.4,                  // rad/s at stride 0; quickens with stride
    quicken: 0.9,              // extra rad/s at stride 1 — the stride runs faster
    arm: 0.16,                 // rad of opposing arm pitch at stride 1
    torso: 0.075,              // rad of torso pitch bob at stride 1
    leg: 0.10,                 // rad of knee flex per leg at stride 1
    rootY: 0.014,              // m of root rise on the bob at stride 1
    sway: 0.12,                // rad of torso roll into the carve at stride 1
}

export function composeHeroTargets(base, C, twist, reach, lead, t, sq = 0, push = 0, stride = 0) {
    const [crouch, lean] = [C[2], C[3]]
    const O = OFFS
    const rec = recBeat(sq)   // #8812 — the landing's recovery beat, dead on a clean land
    const out = {}
    const bone = (name) => out[name] || (out[name] = {})
    const qb = (name, x, y, z) => {
        const b = base[name] && base[name].q
        if (!b) return
        tmpE.set(x * FACE, y, z * FACE)
        tmpQ.setFromEuler(tmpE)
        const q = new THREE.Quaternion(b[0], b[1], b[2], b[3]).multiply(tmpQ)
        bone(name).q = [q.x, q.y, q.z, q.w]
    }
    const pb = (name, dx, dy, dz) => {
        const b = base[name] && base[name].p
        if (!b) return
        bone(name).p = [b[0] + dx * FACE, b[1] + dy, b[2] + dz * FACE]
    }
    const breath = t === undefined ? 0 : Math.sin(t * 2.1)
    pb('root', 0, -crouch * O.rootDropPerCrouch - sq * O.sqDrop + breath * O.breathY, 0)
    qb('root', 0, breath * O.breathYaw * 0.3, 0)
    const keep = Math.max(O.legSpreadKeep, 1 - crouch * 0.6)
    // the kick rides the trail leg (regular kicks the right foot; switch
    // mirrors). Phase needs the clock; a clockless caller holds full reach.
    const kickPhase = push > 0 ? (t === undefined ? 1 : Math.sin(t * O.kickCad)) : 0
    const kickName = lead === 0 ? 'leg-right' : 'leg-left'
    // #4675 — staggered feet: the foot on the lead arm's side rides forward,
    // the other back (regular = left foot fore; switch mirrors). The trail leg
    // the push kicks is already the aft one, so the kick drives from behind.
    const frontLeg = lead === 0 ? 'leg-left' : 'leg-right'
    for (const [side, sgn] of [['leg-left', 1], ['leg-right', -1]]) {
        let x = crouch * O.legCrouch + sq * O.sqKnee
        let dy = crouch * 0.018 * keep
        if (side === kickName && push > 0) {
            x += kickPhase * O.kickHip                                   // toe forward (opposes the crouch fold)
            dy -= (0.5 + 0.5 * kickPhase) * push * O.kickDrop          // foot reaches the ground on the drive half
        }
        qb(side, x, 0, sgn * 0.04 * crouch)
        // #8812 — the recovery beat steps: the lead foot reaches forward to
        // catch the balance; the trail foot holds its stagger.
        pb(side, 0, dy, (side === frontLeg ? 1 : -1) * O.stanceStagger + (side === frontLeg ? rec * O.recStep : 0))
    }
    // #4675 — open hip: regular rolls with the chest turned a few degrees onto
    // the lead shoulder's side (+x = model left), switch mirrors; a spin's
    // look-over twist adds on top of the standing open.
    qb('torso', crouch * O.torsoCrouch + lean * O.torsoLean + sq * O.sqFold + rec * O.recFold, twist * O.torsoTwist + (lead === 0 ? 1 : -1) * O.stanceOpen, 0)
    qb('head', crouch * O.headSpot, twist * O.headTwist, 0)
    const names = ['arm-left', 'arm-right']
    const sgns = [1, -1]
    const rz = [C[6], C[7]]
    const rx = [C[4], C[5]]
    for (let i = 0; i < 2; i++) {
        // #8812 — the recovery beat swings the balance arms wide over the catch.
        let spread = rz[i] * O.armSpread + rec * O.recArm
        let pitch = rx[i] * O.armPitch
        const holding = reach & (i === lead ? 1 : 2)
        if (holding) spread = Math.max(spread, O.reachOut)
        qb(names[i], pitch, 0, sgns[i] * spread)
    }
    // #9474 — the stride cycle rides ON TOP of the composed stance: a second
    // multiply onto whatever qb/pb already wrote (qb/pb compose onto the clip
    // base, so calling them again would replace, not add). stride 0 skips the
    // whole block — every stand/air/grind pose and every old caller stays
    // byte-exact.
    if (stride > 0 && t !== undefined) {
        const R = ROLL_CYCLE
        const ph = t * (R.cad + R.quicken * stride)
        const sw = Math.sin(ph)        // arm swing: lead and trail opposed
        const bob = Math.sin(ph * 2)   // two rises per stride — the deck's beat
        const dq = (name, x, y, z) => {
            const b = out[name] && out[name].q
            if (!b) return
            tmpE.set(x * FACE, y, z * FACE)
            tmpQ.setFromEuler(tmpE)
            const q = new THREE.Quaternion(b[0], b[1], b[2], b[3]).multiply(tmpQ)
            out[name].q = [q.x, q.y, q.z, q.w]
        }
        dq(names[0], sw * stride * R.arm, 0, 0)
        dq(names[1], -sw * stride * R.arm, 0, 0)
        // the torso bobs on the stride and rolls its weight into the carve —
        // the carve already pitches it (lean above); this is the roll axis it
        // never wrote, so a hard carve leans AND loads the turn
        dq('torso', bob * stride * R.torso, 0, C[3] * stride * R.sway)
        dq('leg-left', bob * stride * R.leg, 0, 0)
        dq('leg-right', -bob * stride * R.leg, 0, 0)
        const rp = out.root && out.root.p
        if (rp) out.root.p = [rp[0], rp[1] + bob * stride * R.rootY, rp[2]]
    }
    return out
}

// ── the real board ─────────────────────────────────────────────────────────
// #7800 item 3 — a STREET deck at street proportions, sized against the
// rider's stance: 0.80 m over 0.206 m (Jon's numbers — a real street deck),
// 16 mm of ply under 5 mm of grip, a 48 mm kick over the last 120 mm (a
// popsicle's curl, not the old 135 mm banana), an 8 mm concave, trucks at
// ±0.245 with baseplates, hangers and kingpins, 56 mm urethane on a 192 mm
// hanger — wheel bottoms at −0.120, the rig's own ground line, so the board
// KISSES the concrete instead of sinking 3 cm into it. The underside carries
// a real graphic (roundel + bands, tinted by the shop's paint through
// mats.art) where a stripe used to be. Shares rig.mats so the shop keeps
// painting it. BOARD exports the numbers so grindcheck can law them.
//
// #8592 (goal #7803 item 3, the boards half) — the deck group is SHAPE-AWARE:
// every GEAR row in shop.js carries its own silhouette (len/halfW/kick/tip
// profiles/wheelR/truckX) and its underside brand (`graphic`), so the ladder
// reads as twelve boards, not one board in twelve colours. The builder takes
// the row's shape; `thick` and `dished` stay board constants — the rider's
// stance is poseSkater's frozen territory and the deck top must not move
// under it. The ground kiss is invariant per rung: wheelY = −0.120 + wheelR,
// so a cruiser's fat wheels lift the axle and the urethane keeps kissing the
// concrete. PLAIN's shape IS BOARD — the 'round' tip profile reproduces the
// original bezier constant for constant, so the #7800 laws measure the same
// board they always did.
export const BOARD = {
    len: 0.80, halfW: 0.103, thick: 0.016, dished: 0.008,
    kick: 0.048, kickAt: 0.70,                 // kick rise + where it starts (fraction of half-length)
    gripLen: 0.74, gripHalfW: 0.094, gripThick: 0.005,
    truckX: 0.245, axleZ: 0.096,
    wheelR: 0.028, wheelW: 0.030, wheelY: -0.092,   // bottom = wheelY - wheelR = -0.120
}

// #8592 — the tip language. Each profile is the bezier's own vocabulary at a
// rung's tips: tipX how far the first control pulls in from the tip, tipY how
// wide it sits (× halfW), waist the midship ratio. 'round' IS the #7800
// popsicle (0.05 / 0.82 / 0.90 — the original constants); square holds its
// width to a near-flat corner (old-school), point converges hard (directional
// speed boards), blunt bulges past the waist (cruisers).
const TIP_PROFILES = {
    round: { tipX: 0.05, tipY: 0.82, waist: 0.90 },
    square: { tipX: 0.018, tipY: 0.99, waist: 0.86 },
    point: { tipX: 0.10, tipY: 0.42, waist: 0.88 },
    blunt: { tipX: 0.06, tipY: 0.96, waist: 0.94 },
}

// The row's shape over BOARD's constants — the defaults ARE the street deck,
// so a shape-less build (grindcheck's one-arg call, the ghost) is #7800's board.
const resolveShape = (shape) => ({
    len: shape?.len ?? BOARD.len,
    halfW: shape?.halfW ?? BOARD.halfW,
    thick: BOARD.thick,                            // constant — the stance is frozen
    dished: BOARD.dished,                          // constant — midship concave reads nowhere at chase scale
    kick: shape?.kick ?? BOARD.kick,
    kickAt: shape?.kickAt ?? BOARD.kickAt,
    nose: shape?.nose ?? 'round',
    tail: shape?.tail ?? 'round',
    wheelR: shape?.wheelR ?? BOARD.wheelR,
    truckX: shape?.truckX ?? BOARD.truckX,
    graphic: shape?.graphic ?? 'roundel',
})

// #10492 — the outline as its own function: the deck mesh and the ply sleeve
// (#10492) both draw it, so the sleeve can never drift off the deck's own
// silhouette. nose tip → midship (+y side) → tail tip → midship (−y side) →
// back; the two halves carry their own tip language, so a point-nose/round-tail
// deck is a real shape and not a mirrored sticker
function deckShape(len, halfW, nose = 'round', tail = 'round') {
    const hl = len / 2
    const s = new THREE.Shape()
    const PN = TIP_PROFILES[nose] || TIP_PROFILES.round
    const PT = TIP_PROFILES[tail] || TIP_PROFILES.round
    const wN = halfW * PN.waist, wT = halfW * PT.waist
    s.moveTo(hl, 0)
    s.bezierCurveTo(hl - PN.tipX, halfW * PN.tipY, hl * 0.55, wN, 0, wN * 1.02)
    s.bezierCurveTo(-hl * 0.55, wT, -hl + PT.tipX, halfW * PT.tipY, -hl, 0)
    s.bezierCurveTo(-hl + PT.tipX, -halfW * PT.tipY, -hl * 0.55, -wT, 0, -wT * 1.02)
    s.bezierCurveTo(hl * 0.55, -wN, hl - PN.tipX, -halfW * PN.tipY, hl, 0)
    return s
}

function deckGeometry(len, halfW, thick, { dished = 0, kick = 0, kickAt = 0.70, nose = 'round', tail = 'round' } = {}) {
    const hl = len / 2
    const s = deckShape(len, halfW, nose, tail)
    const geo = new THREE.ExtrudeGeometry(s, {
        depth: thick, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 12,
    })
    geo.rotateX(-Math.PI / 2)
    geo.translate(0, -thick / 2, 0)
    geo.computeVertexNormals()
    const pos = geo.attributes.position
    const nrm = geo.attributes.normal
    const KICK_AT = hl * kickAt, KICK_SPAN = hl - KICK_AT
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
        const ax = Math.abs(x)
        const q = Math.max(0, (ax - KICK_AT) / KICK_SPAN)
        let dy = kick * q * q                          // nose/tail kick — a street curl
        if (dished && nrm.getY(i) > 0.7 && q < 0.5) { // concave, top faces, midship
            const zz = Math.min(1, Math.abs(z) / halfW)
            dy -= dished * (1 - zz * zz)
        }
        pos.setY(i, y + dy)
    }
    geo.computeVertexNormals()
    return geo
}

// #10492 (Jon's #7803 item 6) — the ply sleeve. A real street deck's edge is
// seven plies of maple and that light/dark band is the tell that reads at
// chase distance, where the 16 mm of ply is two pixels and the deck side is a
// single slab colour. One non-indexed ribbon around the deck's own outline
// (deckShape), pushed 1.2 mm proud of the bevel so it never z-fights the deck
// side, kicked with the deck by the same q law so the band follows the nose
// and tail curl, and vertex-coloured per ply: light maple, dark, light. The
// sleeve is a child of the deck group like every other piece, so the paint
// watch retires it with the rest; DoubleSide because a sleeve's winding is not
// the point — its colour is.
const PLY_LIGHT = [0.788, 0.627, 0.416]      // 201,160,106 — the grip wear's own maple
const PLY_DARK = [0.502, 0.373, 0.227]
function buildPlySleeve(B, mats, deck) {
    if (!mats.ply) mats.ply = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide })
    const pts = deckShape(B.len, B.halfW, B.nose, B.tail).getPoints(48)
    const n = pts.length
    const hl = B.len / 2, KICK_AT = hl * B.kickAt, KICK_SPAN = hl - KICK_AT
    const kickOf = (x) => { const q = Math.max(0, (Math.abs(x) - KICK_AT) / KICK_SPAN); return B.kick * q * q }
    const rows = [-B.thick / 2, -B.thick / 2 + 0.0053, B.thick / 2 - 0.0053, B.thick / 2]
    const bands = [PLY_LIGHT, PLY_DARK, PLY_LIGHT]
    const pos = [], col = []
    const push = (x, y, z, c) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]) }
    for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[(i + 1) % n]
        // outward 2D normal of the CCW outline, from the neighbouring tangent
        const a = pts[(i - 1 + n) % n], b = pts[(i + 2) % n]
        let tx = b.x - a.x, ty = b.y - a.y
        const tl = Math.hypot(tx, ty) || 1
        tx /= tl; ty /= tl
        const ox = ty, oy = -tx                       // CCW outward
        for (let k = 0; k < 3; k++) {
            const c = bands[k]
            const x0 = p.x + ox * 0.0012, z0 = -(p.y + oy * 0.0012)
            const x1 = q.x + ox * 0.0012, z1 = -(q.y + oy * 0.0012)
            const y0 = rows[k] + kickOf(x0), y1 = rows[k] + kickOf(x1)
            const y2 = rows[k + 1] + kickOf(x1), y3 = rows[k + 1] + kickOf(x0)
            push(x0, y0, z0, c); push(x1, y1, z1, c); push(x1, y2, z1, c)
            push(x0, y0, z0, c); push(x1, y2, z1, c); push(x0, y3, z0, c)
        }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    geo.computeVertexNormals()
    deck.add(new THREE.Mesh(geo, mats.ply))
}

// #8592 — the underside brand at 3D scale: DECK_MARKS' rack language rebuilt
// as thin code-generated solids on mats.art (the shop paint owns that material
// — applyDeck tints every piece, glow or white, exactly as #4315 authored).
// PLAIN keeps #7800's own roundel + bands: the born-wearing board carries no
// brand mark up top, and the law measures these three pieces. Every coordinate
// scales with the rung's length, so a cruiser's windows sit on a cruiser.
function buildUndersideGraphic(kind, B, mats, deck) {
    if (!mats.art) mats.art = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0x000000 })
    // #10492 — the brand sits proud of the ink panel (panel bottom -0.0125),
    // so the flip shows graphic-on-contrast instead of teal-on-teal
    const gy = -B.thick / 2 - 0.0055
    const bar = (x, z, len, wid, ry = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.002, wid), mats.art)
        m.position.set(x, gy, z)
        m.rotation.y = ry
        deck.add(m)
    }
    const dot = (x, z, r) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.002, 12), mats.art)
        m.position.set(x, gy, z)
        deck.add(m)
    }
    const L = B.len
    switch (kind) {
        case 'line':      // NEON LINE — the lane itself, plus two ticks off it
            bar(0, 0, L * 0.78, 0.016)
            bar(L * 0.28, 0.03, 0.05, 0.01, 0.5)
            bar(-L * 0.28, -0.03, 0.05, 0.01, 0.5)
            break
        case 'grain':     // MAPLE DISTRICT — open grain on both rims
            bar(0, -0.028, L * 0.70, 0.007)
            bar(0.02, 0, L * 0.74, 0.007)
            bar(-0.02, 0.028, L * 0.70, 0.007)
            break
        case 'wing':      // CROOKED CANARY — wing + body
            bar(0.02, 0.024, 0.16, 0.014, -0.5)
            bar(0.02, -0.024, 0.16, 0.014, 0.5)
            dot(-0.06, 0, 0.016)
            break
        case 'split':     // PANDA PAL — the street-red split, the pair watching
            bar(0, 0, L * 0.62, 0.016)
            dot(-0.12, 0.035, 0.014)
            dot(-0.12, -0.035, 0.014)
            break
        case 'hatch':     // FEEBLE GOLD — the grip hatch
            bar(0.10, 0.02, 0.10, 0.010, 0.7)
            bar(0.16, 0.02, 0.10, 0.010, 0.7)
            bar(0.22, 0.02, 0.10, 0.010, 0.7)
            break
        case 'hum':       // VIOLET ALLEY — the alley hums, two crosses
            bar(0.12, 0, 0.09, 0.012)
            bar(0.12, 0, 0.012, 0.09)
            bar(-0.10, 0.02, 0.06, 0.009)
            bar(-0.10, 0.02, 0.009, 0.06)
            break
        case 'moon':      // MEGA MIDNIGHT — the quiet plaza's moon + stars
            dot(0.13, 0, 0.042)
            dot(-0.08, 0.03, 0.008)
            dot(-0.14, -0.02, 0.006)
            break
        case 'crown':     // THE GAME — the crown: band + three peaks
            bar(0.11, 0, 0.14, 0.011)
            bar(0.065, 0.016, 0.05, 0.009, -0.9)
            bar(0.11, 0, 0.06, 0.009, Math.PI / 2)
            bar(0.155, -0.016, 0.05, 0.009, 0.9)
            break
        case 'roll':      // AFTER CREDITS — three lines climbing the silver
            bar(0.06, 0, 0.05, 0.010, Math.PI / 2)
            bar(0.12, 0, 0.08, 0.010, Math.PI / 2)
            bar(0.18, 0, 0.06, 0.010, Math.PI / 2)
            break
        case 'windows':   // NIGHT BUS — lit windows, yellow as its wheels
            bar(-0.08, 0.03, 0.07, 0.024)
            bar(0.08, -0.03, 0.07, 0.024)
            break
        case 'skyline':   // GRIND CITY — the whole plaza, cyan as its wheels
            bar(-0.10, -0.02, 0.05, 0.018, Math.PI / 2)
            bar(0.00, 0.00, 0.09, 0.018, Math.PI / 2)
            bar(0.10, 0.02, 0.06, 0.018, Math.PI / 2)
            break
        case 'roundel':   // PLAIN PLAZA — #7800's own, unchanged (the law measures it)
        default:
            dot(0.13, 0, 0.055)
            bar(-0.17, 0, 0.30, 0.052)
            bar(-0.30, 0, 0.14, 0.052)
            break
    }
}

// #8592 — free the buffers a previous build retired. NEVER inside the frame
// that captured them: the renderer holds the geometry reference from
// projectObject, so a swap retires and the NEXT fire disposes (one frame of
// lag happens behind the opaque shop overlay — the deck changes there, never
// mid-run).
function retireDeckGeo(rig) {
    for (const g of rig.deckRetire || []) g.dispose()
    rig.deckRetire = []
}

// #8726 — the worn street grip. A flat hex of tape is a void at chase
// distance: the pair-leg read of the board is a dark sliver. This draws the
// wear of a 90s street deck into a small canvas instead — grain, ply scuffed
// through at both bolt clusters (the stance anchor), curb scrapes along the
// grip's long edges at the tips, a tail-snap scar and a front-foot sheen —
// tinted by the rung's own tape hex, because the paint channel is still
// applyDeck's: syncBoardPaint re-tints the canvas when the hex swaps. Pure
// canvas calls on any 2D context, exported so grindcheck can drive it with a
// recording stub (no DOM in Node — the browser-only CanvasTexture hangs off
// wornGripMat below).
const PLY_RGB = '201,160,106'            // raw maple under the tape
function gripWearRng(hex) {
    let a = (hex >>> 8) ^ 0x9e3779b9
    return () => {
        a |= 0; a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
export function drawGripWear(ctx, W, H, hex, B) {
    const rnd = gripWearRng(hex)
    ctx.fillStyle = `#${hex.toString(16).padStart(6, '0')}`
    ctx.fillRect(0, 0, W, H)
    // grain — the speckle that keeps the top from reading as a flat void
    for (let i = 0; i < 2200; i++) {
        ctx.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${(0.04 + rnd() * 0.05).toFixed(3)})` : `rgba(0,0,0,${(0.05 + rnd() * 0.06).toFixed(3)})`
        ctx.fillRect(rnd() * W, rnd() * H, rnd() < 0.85 ? 1 : 2, 1)
    }
    const gl = B.len - 0.06
    const uOf = (x) => (x + gl / 2) / gl          // deck-local x → canvas u
    // bolt clusters — ply scuffed through at each truck's bolt circle, four
    // bolt dots sunk in the wear: where the feet live, and the anchor the
    // reference's feet-on-bolts read has on a real deck
    for (const sx of [-1, 1]) {
        const cx = uOf(sx * B.truckX) * W, cy = H / 2
        for (let k = 0; k < 3; k++) {
            ctx.fillStyle = `rgba(${PLY_RGB},${(0.16 + k * 0.1).toFixed(2)})`
            ctx.beginPath()
            ctx.ellipse(cx + (rnd() - 0.5) * 6, cy + (rnd() - 0.5) * 5, 26 - k * 5, 15 - k * 3, (rnd() - 0.5) * 0.6, 0, Math.PI * 2)
            ctx.fill()
        }
        for (const [dx, dy] of [[-9, -7], [9, -7], [-9, 7], [9, 7]]) {
            ctx.fillStyle = 'rgba(12,10,8,0.85)'
            ctx.beginPath()
            ctx.arc(cx + dx, cy + dy, 2.2, 0, Math.PI * 2)
            ctx.fill()
        }
    }
    // tip scrapes — curb burns along the grip's long edges at both ends
    for (const edge of [0.055, 0.945]) {
        for (const end of [0.05, 0.95]) {
            for (let k = 0; k < 3; k++) {
                ctx.strokeStyle = `rgba(${PLY_RGB},${(0.14 + rnd() * 0.14).toFixed(2)})`
                ctx.lineWidth = 1.5 + rnd() * 1.5
                const x0 = W * (end + (rnd() - 0.5) * 0.05)
                ctx.beginPath()
                ctx.moveTo(x0 - 14 - rnd() * 10, H * edge + (rnd() - 0.5) * 6)
                ctx.lineTo(x0 + 14 + rnd() * 10, H * edge + (rnd() - 0.5) * 6)
                ctx.stroke()
            }
        }
    }
    // tail snap — the pop scar across the tail kick
    ctx.strokeStyle = `rgba(${PLY_RGB},0.34)`
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.ellipse(W * 0.045, H / 2, 10, H * 0.3, 0.12, -1.1, 1.1)
    ctx.stroke()
    // front-foot sheen — polished grip where the front sole pivots
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.beginPath()
    ctx.ellipse(uOf(B.truckX) * W, H / 2, 34, 20, 0, 0, Math.PI * 2)
    ctx.fill()
}

// The browser side: one canvas + texture + material per rig, re-tinted by the
// paint watch. Node (grindcheck) has no document — the slab keeps the flat
// mats.grip there, and the laws measure geometry, which never moves.
function wornGripMat(rig, B) {
    if (typeof document === 'undefined') return rig.mats.grip
    if (!rig.gripWear) {
        const cv = document.createElement('canvas')
        cv.width = 512
        cv.height = 160
        const tex = new THREE.CanvasTexture(cv)
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = 4
        rig.gripWear = {
            ctx: cv.getContext('2d'), tex,
            mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: tex }),
            hex: -1, B,
        }
    }
    rig.gripWear.B = B
    repaintGripWear(rig, rig.mats.grip.color.getHex())
    return rig.gripWear.mat
}
function repaintGripWear(rig, hex) {
    const g = rig.gripWear
    if (!g || g.hex === hex) return
    drawGripWear(g.ctx, g.tex.image.width, g.tex.image.height, hex, g.B)
    g.tex.needsUpdate = true
    g.hex = hex
}

export function buildRealBoard(rig) {
    if (!rig.deck || !rig.mats || rig.realBoard) return
    rig.realBoard = true
    buildBoardShape(rig, null, true)
}

// The builder itself — shape (a GEAR row's `shape`, or null for BOARD) in,
// the whole board out: deck, grip, underside brand, two truck pivots with
// plates/kingpins/hangers and four wheels that honour the spin contract
// (rotation.x caps the axle, rotation.y rolls — poseSkater's law, rebuilt per
// wheel exactly as #4315 authored it). The paint-watch rides the deck mesh:
// applyDeck (art.js, frozen) repaints mats.deck's colour per equipped rung —
// that colour is the rig's only state channel — and syncBoardPaint reads it
// back at render time, so the board the player rides IS the board the shop
// sells, silhouette and graphics included.
export function buildBoardShape(rig, shape, first) {
    const { deck, mats } = rig
    retireDeckGeo(rig)
    while (deck.children.length) {
        const c = deck.children.pop()
        c.traverse((o) => {
            if (!o.geometry) return
            if (first) o.geometry.dispose()        // nothing has rendered yet — free now
            else rig.deckRetire.push(o.geometry)   // mid-session swap — retire, free next fire
        })
    }
    rig.wheels.length = 0
    rig.trucks = []
    const B = resolveShape(shape)
    const wheelY = -0.120 + B.wheelR               // the ground kiss, invariant per rung
    const deckMesh = new THREE.Mesh(deckGeometry(B.len, B.halfW, B.thick, { dished: B.dished, kick: B.kick, kickAt: B.kickAt, nose: B.nose, tail: B.tail }), mats.deck)
    deckMesh.castShadow = true
    deck.add(deckMesh)
    // grip slab — sits on the deck's (dished) top and follows the kicks; the
    // inset scales with the rung, so a wide board wears a wide grip band
    const gripGeo = deckGeometry(B.len - 0.06, B.halfW - 0.009, BOARD.gripThick, { kick: B.kick * 0.8, kickAt: B.kickAt, nose: B.nose, tail: B.tail })
    const gpos = gripGeo.attributes.position
    for (let i2 = 0; i2 < gpos.count; i2++) gpos.setY(i2, gpos.getY(i2) + B.thick / 2 + BOARD.gripThick / 2 + 0.001)
    gripGeo.computeVertexNormals()
    // #8726 — grip UVs from position: ExtrudeGeometry's own uv lives in
    // shape-space metres; the wear canvas needs 0..1 across the slab
    const guv = gripGeo.attributes.uv
    const ggl = B.len - 0.06, ghw = B.halfW - 0.009
    for (let i2 = 0; i2 < guv.count; i2++) guv.setXY(i2, (gpos.getX(i2) + ggl / 2) / ggl, (gpos.getZ(i2) + ghw) / (2 * ghw))
    guv.needsUpdate = true
    const gripMesh = new THREE.Mesh(gripGeo, wornGripMat(rig, B))
    deck.add(gripMesh)
    // #10492 — the ply sleeve rides the deck's rim; the underside ink panel
    // closes the bottom so the brand reads on contrast mid-flip
    buildPlySleeve(B, mats, deck)
    const inkGeo = deckGeometry(B.len - 0.024, B.halfW - 0.007, 0.0045, { kick: B.kick, kickAt: B.kickAt, nose: B.nose, tail: B.tail })
    inkGeo.translate(0, -(B.thick / 2 + 0.0045 / 2), 0)   // top flush at the deck's bottom face, 4.5 mm proud below
    inkGeo.computeVertexNormals()
    if (!mats.ink) mats.ink = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.5, metalness: 0.1 })
    deck.add(new THREE.Mesh(inkGeo, mats.ink))
    // underside graphic — the rung's brand; the shop's paint tints it through
    // mats.art (applyDeck owns that material)
    buildUndersideGraphic(B.graphic, B, mats, deck)
    const wheelGroup = []
    for (const sx of [-1, 1]) {
        // #4956 slice 117: one pivot per truck, parked AT THE DECK ORIGIN.
        // The carve channel (art.js poseSkater) rolls the pivot — the wheels
        // trail the deck's lead roll through the kingpins — and squats it into
        // the load. The origin keeps every wheel's local position untouched
        // (#4315's sign-diversity law reads w.position) and the spin contract
        // (rotation.x caps the axle, rotation.y rolls) stays the wheel's own;
        // the pivot carries the roll so the axle tilts WITH the truck.
        const pivot = new THREE.Group()
        deck.add(pivot)
        rig.trucks.push({ pivot, sx })
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.006, 0.135), mats.truck || (mats.truck = new THREE.MeshStandardMaterial({ color: 0xbcc3cb, metalness: 0.6, roughness: 0.4 })))
        plate.position.set(sx * B.truckX, -B.thick / 2 - 0.003, 0)
        plate.castShadow = true
        plate.name = 'baseplate'
        pivot.add(plate)
        // #8726 stage 2 — the truck stops being toy parts. The old kingpin was
        // a stub floating 41 mm above the hanger, so at the push-stroke angle
        // the whole axle assembly hung in air: a cast neck now bridges plate
        // and axle (the hanger's centre body), the kingpin runs through the
        // neck at its real lean with a hex nut under it, the axle tube reaches
        // past the urethane for hex axle nuts, and bearing shields close the
        // inboard wheel faces. Proportions stay on the rung's own numbers —
        // the neck spans plate-bottom to tube-top, the nut sits on the
        // kingpin's low end, the nuts thread on past the wheel faces.
        // #10492 — the cast neck and axle tube run fat enough to read at chase
        // distance: at 13-14 mm the whole truck was sub-pixel and the board
        // floated on wheel dots; the casting now carries a visible metal mass
        // between plate and urethane.
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.027, 0.072, 10), mats.truck)
        neck.position.set(sx * B.truckX, -B.thick / 2 - 0.039, 0)
        neck.name = 'hangar-neck'
        pivot.add(neck)
        const kingpin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.082, 8), mats.truck)
        kingpin.position.set(sx * B.truckX, -B.thick / 2 - 0.039, 0)
        kingpin.rotation.z = sx * 0.35
        kingpin.name = 'kingpin'
        pivot.add(kingpin)
        const knut = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.009, 6), mats.truck)
        knut.position.set(sx * (B.truckX + 0.0141), -B.thick / 2 - 0.0775, 0)
        knut.rotation.z = sx * 0.35
        knut.name = 'kingpin-nut'
        pivot.add(knut)
        const hangar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.235, 10), mats.truck)
        hangar.rotation.x = Math.PI / 2
        hangar.position.set(sx * B.truckX, wheelY, 0)
        hangar.name = 'axle'
        pivot.add(hangar)
        for (const sz of [-1, 1]) {
            const w = new THREE.Mesh(new THREE.CylinderGeometry(B.wheelR, B.wheelR, BOARD.wheelW, 16), mats.wheel)
            w.rotation.x = Math.PI / 2                    // spin contract: rotation.y = roll (art.js poseSkater)
            w.position.set(sx * B.truckX, wheelY, sz * BOARD.axleZ)
            w.castShadow = true
            w.name = 'wheel'
            pivot.add(w)
            wheelGroup.push(w)
            const shield = new THREE.Mesh(new THREE.CylinderGeometry(B.wheelR * 0.62, B.wheelR * 0.62, 0.003, 12), mats.truck)
            shield.rotation.x = Math.PI / 2
            shield.position.set(sx * B.truckX, wheelY, sz * (BOARD.axleZ - BOARD.wheelW / 2 - 0.0015))
            shield.name = 'bearing-shield'
            pivot.add(shield)
            const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 6), mats.truck)
            nut.rotation.x = Math.PI / 2
            nut.position.set(sx * B.truckX, wheelY, sz * (BOARD.axleZ + BOARD.wheelW / 2 + 0.004))
            nut.name = 'axle-nut'
            pivot.add(nut)
        }
    }
    for (const w of wheelGroup) rig.wheels.push(w)
    // #8592 — the paint-watch: one getHex per frame, a rebuild only when the
    // rung actually changes. The ghost's glass (0x39d7ff) matches no row and
    // never swaps; the player's board wears whatever the till painted.
    deckMesh.onBeforeRender = () => syncBoardPaint(rig)
    rig.deckPaintHex = mats.deck.color.getHex()
    rig.deckShape = B
}

// #8592 — the watch body, exported so grindcheck can drive it in Node: paint
// a rung's deck hex, fire, and the board must BE that rung — silhouette
// measured off the built geometry, wheels still kissing the ground line.
export function syncBoardPaint(rig) {
    const { deck, mats } = rig
    if (!deck || !mats || !mats.deck) return
    repaintGripWear(rig, mats.grip.color.getHex())   // #8726 — the tape channel re-tints the wear canvas
    retireDeckGeo(rig)                       // last fire's retired buffers — the renderer is done with them
    const hex = mats.deck.color.getHex()
    if (hex === rig.deckPaintHex) return
    const row = GEAR.find((g) => g.deck === hex && g.shape)
    if (!row) { rig.deckPaintHex = hex; return }   // unknown paint — the shape stays as built
    buildBoardShape(rig, row.shape, false)
}

// ── #12293 — persona paint: the park shows the persona ─────────────────────
// The roster differentiates by feel (this file's header law) and the park
// showed none of it: the till lists nine personas, the park knows one rider.
// The look half rides the EXISTING rig — no new mesh, no new GLB (docs/MODELS.md
// holds the line): the body-mesh is ONE skinned mesh, so its part split is read
// off the skin weights at attach time — the dominant joint per vertex IS the
// honest part (torso = shirt, leg bones = pants, arm bones = sleeves) — painted
// as vertex colors on a cloned material. The clone drops the map: the atlas
// cells under those buckets are flat color blocks, and vertex color × a
// saturated map is mud. The head-mesh keeps its map (the face is baked into
// it) and wears the persona's skin hue as a plain material tint — the same door
// applyWear opens on m.pad. The ghost never wears a persona (#4359: its cyan
// glass is the rival's read, not the player's), and Node never sees any of it:
// the GLB does not load there (wornGripMat's own door — grindcheck's fake hero
// has no personaPaint and syncPersonaPaint returns on the missing key).
const PERSONA_BUCKET = { torso: 0, 'leg-left': 1, 'leg-right': 1, 'arm-left': 2, 'arm-right': 2 }

function buildPersonaPaint(rig, gltf) {
    let body = null
    let head = null
    gltf.scene.traverse((o) => {
        if (!o.isSkinnedMesh) return
        if (o.name === 'body-mesh') body = o
        else if (o.name === 'head-mesh') head = o
    })
    if (!body || !head || !body.skeleton || !body.geometry.attributes.skinIndex) return
    const names = body.skeleton.bones.map((b) => b.name)
    const si = body.geometry.attributes.skinIndex
    const sw = body.geometry.attributes.skinWeight
    const bucket = new Uint8Array(si.count)
    for (let i = 0; i < si.count; i++) {
        let best = 0
        let bw = -1
        for (let k = 0; k < 4; k++) {
            const w = sw.getComponent(i, k)
            if (w > bw) { bw = w; best = si.getComponent(i, k) }
        }
        const b = PERSONA_BUCKET[names[best]]
        bucket[i] = b === undefined ? 0 : b   // an unweighted vertex rides the shirt, never a hole
    }
    const bodyMat = body.material.clone()
    bodyMat.map = null
    bodyMat.vertexColors = true
    bodyMat.needsUpdate = true
    body.material = bodyMat
    const headMat = head.material.clone()
    head.material = headMat
    const colors = new THREE.BufferAttribute(new Float32Array(si.count * 3), 3)
    body.geometry.setAttribute('color', colors)
    rig.personaPaint = { bucket, colors, bodyMat, headMat, hex: -1 }
}

/** #12293 — the paint watch, in the board's own pattern (#8592): one id compare
 *  per frame, a repaint only when the persona actually swaps. The hues ride the
 *  skin-weight buckets; the skin hue tints the head's own material. */
export function syncPersonaPaint(rig, id) {
    const pp = rig?.personaPaint
    if (!pp) return
    const look = riderLook(id)
    const hex = (((look.shirt << 24) | (look.sleeve << 16) | (look.pants << 8) | look.skin) >>> 0)
    if (pp.hex === hex) return
    pp.hex = hex
    const c = new THREE.Color()
    for (let i = 0; i < pp.bucket.length; i++) {
        const b = pp.bucket[i]
        c.setHex(b === 1 ? look.pants : b === 2 ? look.sleeve : look.shirt)
        pp.colors.setXYZ(i, c.r, c.g, c.b)
    }
    pp.colors.needsUpdate = true
    pp.headMat.color.setHex(look.skin)
}

// ── gear that rides the bones ──────────────────────────────────────────────
// Exported for grindcheck (#4359): the helmet skirt and the welded-shoe list
// are provable on a fake hero — the GLB never loads in Node.
export function buildGear(rig, hero, ink = false) {
    const { head } = hero.bones
    const lm = rig.mats
    rig.heroShoes = []
    const gear = []                     // #7770 — the bone-mounted fitout, for the ink pass
    if (head) {
        const helm = new THREE.Group()
        // #4359 (item 3): the dome's skirt reaches below the head equator —
        // at 0.62π it stopped above the baked cap, which then showed under
        // the helmet. 0.72π at r 0.095 covers the skull line.
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.72), lm.helm)
        dome.position.y = 0.05
        dome.castShadow = true
        helm.add(dome)
        gear.push(dome)
        // #4643: gear z-offsets run +Z — the model's own forward. The old −z
        // placements sat ahead only because the (wrong) yaw mirrored the body.
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.028, 0.11), lm.helm)
        visor.position.set(0, 0.048, 0.085)
        helm.add(visor)
        gear.push(visor)
        helm.position.set(0, 0.115, 0.004)
        helm.visible = false
        head.add(helm)
        rig.heroHelm = helm
        const cap = new THREE.Group()
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.03, 12), lm.pad)
        band.rotation.x = Math.PI / 2
        band.position.set(0, 0.06, 0)
        cap.add(band)
        gear.push(band)
        cap.position.set(0, 0.108, 0)
        head.add(cap)
        rig.heroCap = cap
    }
    for (let i = 0; i < hero.legBones.length; i++) {
        const lb = hero.legBones[i]
        const knee = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.05), lm.pad)
        knee.position.set(0, -0.075, 0.052)          // #4643: kneecap side = model +Z
        knee.visible = false
        lb.add(knee)
        rig.knees.push(knee)
        gear.push(knee)
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.035, 0.15), lm.foot)
        shoe.position.set(0, -0.16, 0.03)             // #4643: toes point model +Z
        lb.add(shoe)
        rig.heroShoes.push(shoe)   // #4359: weldBoots pins these to the deck
        gear.push(shoe)
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.045, 10), lm.sole)
        sock.position.set(0, -0.125, 0.012)
        lb.add(sock)
        gear.push(sock)
    }
    for (const ab of hero.armBones) {
        const elbow = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.05), lm.pad)
        elbow.position.set(0, -0.055, 0.006)          // #4643: model-space z, +Z forward
        elbow.visible = false
        ab.add(elbow)
        rig.elbows.push(elbow)
        gear.push(elbow)
    }
    // #7770 — the gear ink: one BackSide hull per piece, a CHILD at identity
    // transform sharing the piece's geometry, so applyWear's visibility flips
    // and the weldBoots shoe quaternion carry the rim for free — the ink can
    // never outlive the gear it outlines, and the hidden helm/knees/elbows
    // stay hidden with their shells. Render-only: the sim, the poses and the
    // paint contract never see the shells. The ghost stays uninked (#7768's
    // law: its cyan glass is the rival's read, not the player's).
    if (ink) {
        for (const gm of gear) {
            const shell = new THREE.Mesh(gm.geometry, gearInkMat())
            shell.castShadow = false
            shell.receiveShadow = false
            shell.frustumCulled = false
            gm.add(shell)
        }
    }
}

// ── the live rig hook ──────────────────────────────────────────────────────
export function attachRider(rig, { ghost = false } = {}) {
    buildRealBoard(rig)
    if (!rig.g || rig.hero || rig.heroFailed) return Promise.resolve(false)
    return Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        fetch(modelUrlFor(ghost)).then((res) => { if (!res.ok) throw new Error(`skater glb ${res.status}`); return res.arrayBuffer() }),
    ]).then(async ([mod, buf]) => {
        const gltf = await new mod.GLTFLoader().parseAsync(buf, '')
        const clips = {}
        for (const a of gltf.animations) clips[a.name] = a
        const bones = {}
        gltf.scene.traverse((o) => { bones[o.name] = o })
        for (const need of ['root', 'leg-left', 'leg-right', 'torso', 'arm-left', 'arm-right', 'head']) {
            if (!bones[need]) throw new Error(`skater rig missing bone ${need}`)
        }
        const model = new THREE.Group()
        model.add(gltf.scene)
        // #8519 — the body stands ON the ground: every GLB mesh casts and
        // catches the sun's shadow, so the rider (on the deck, in the air, on
        // a ramp or a rail) reads anchored to whatever is below instead of
        // floating over a blank concrete plane. The ink shells stay
        // shadowless — they are an outline, not a body (added below).
        gltf.scene.traverse((o) => {
            if (!o.isMesh) return
            o.castShadow = true
            o.receiveShadow = true
        })
        // #7715 item 1 — the proportion pass: taller and slimmer than the
        // pack's chunky authoring, so the chase-distance silhouette reads as
        // a person (see RIDER_TALL/RIDER_SLIM above).
        model.scale.set(RIDER_SCALE * RIDER_SLIM, RIDER_SCALE * RIDER_TALL, RIDER_SCALE * RIDER_SLIM)
        model.position.y = RIDER_Y
        model.rotation.y = RIDER_YAW
        if (ghost) {
            // #4359 item 5: the ghost now rides its own body (skater-girl) —
            // different silhouette, still dressed in the park's cyan glass.
            // #8519: the traverse above arms castShadow on every mesh; the
            // ghost stays shadowless by design (index.jsx: "presence, not a
            // duplicate") — a translucent record must not ground itself.
            gltf.scene.traverse((o) => {
                if (!o.isMesh) return
                o.castShadow = false
                o.receiveShadow = false
                o.material = o.material.clone()
                o.material.color.setHex(0x6fe9ff)
                o.material.transparent = true
                o.material.opacity = 0.88
                o.material.emissive = new THREE.Color(0x1899b8)
                o.material.emissiveIntensity = 0.35
            })
        }
        // the primitives stand down: body, cap and helmet are replaced.
        for (const m of [...rig.legs, ...rig.arms, rig.torso, rig.head, rig.capTop, rig.brim]) if (m) m.visible = false
        rig.helmG.visible = false
        rig.capTop.visible = false
        rig.brim.visible = false
        // #12293 — the persona's four channels ride the same rig: buckets
        // off the skin weights, built once, repainted by the frame's watch.
        // THE ORDER IS THE FIX: this runs BEFORE the ink shells exist, because
        // the shells are src.clone() — same names, same tree — and the paint
        // traverse is last-wins. Painted after the shells (the first attempt)
        // it swapped the SHELLS' ink materials instead of the real meshes':
        // the probe read personaPaint true on the shell clones while the render
        // kept the atlas kit (the read=commit violation #12293's first leg hit).
        // Shells clone the geometry after the color attribute exists; their
        // edgeInkMat is vertexColors:false, so the attribute rides harmless.
        if (!ghost) buildPersonaPaint(rig, gltf)
        // #7715 item 1 slice 2 — the ink shells (see edgeInkMat above): one
        // BackSide hull per skinned body mesh, sharing the original's skeleton
        // so it deforms bone-for-bone. Collected before any add so the traverse
        // never walks the shells it creates.
        if (!ghost) {
            const skinned = []
            gltf.scene.traverse((o) => { if (o.isSkinnedMesh) skinned.push(o) })
            for (const src of skinned) {
                const shell = src.clone()
                shell.material = edgeInkMat()
                shell.castShadow = false
                shell.receiveShadow = false
                shell.frustumCulled = false
                if (src.parent) src.parent.add(shell)
            }
        }
        const hero = {
            model,
            bones,
            clips,
            legBones: [bones['leg-left'], bones['leg-right']],
            armBones: [bones['arm-left'], bones['arm-right']],
            cur: {},
            key: '',
        }
        rig.g.add(model)
        rig.hero = hero
        rig.knees.length = 0
        rig.elbows.length = 0
        rig.ankles.length = 0
        buildGear(rig, hero, !ghost)
        if (rig.lastWorn) import('./art.js').then((A) => A.applyWear(rig, rig.lastWorn))
        if (import.meta.env && import.meta.env.DEV && typeof window !== 'undefined') {
            window.__skater = { ok: true, ghost: !!ghost, clips: Object.keys(clips).length, bones: Object.keys(bones).length }
        }
        // poseSkater drives it: clip sample + wind-blended channels → bones.
        rig.heroPoseFn = (s, D, twist, t, sq = 0, push = 0) => {
            const clipName = clipForState(s)
            const clip = clips[clipName] || clips.idle || clips['skate-stand']
            const dur = CLIP_CYCLE[clipName] || clip.duration || 0
            const base = clip ? sampleClip(clip, dur ? t % dur : 0) : {}
            const lead = s.sw ? 1 : 0
            const reach = (D[6] > 1.5 ? 1 : 0) | (D[7] > 1.5 ? 2 : 0)   // poseSkater's hands bitmask, re-read from the wind-blended rz spread
            // #9474 — the stride cycle is the grounded cruise's only motion:
            // gated on the ground (the air/grind/manual/stall poses own their
            // states), dead at rest (the stand clip owns that), fuller the
            // faster the roll runs.
            const rolling = !s.air && !s.grind && !s.manual && !s.stall && s.phase !== 'tumble'
            const stride = rolling ? Math.min(1, Math.max(0, ((s.speed || 0) - 1.2) / 5)) : 0
            const targets = composeHeroTargets(base, D, twist, reach, lead, t, sq, push, stride)
            // #4359 (item 2): while a grab is held, the reach arms aim at the
            // deck's edge and ride it through flips — the flip arrives raw
            // (deck.rotation.y's formula, same as poseSkater's).
            const at = s.airTrick
            const grab = (s.air && at && at.grab) || (s.grind && s.grind.grab) || null
            const gripT = (s.air && at && at.grab) ? (at.t || 0) : ((s.grind && s.grind.grab) ? (s.grind.grabT || 0) : 0)
            const flipRad = (s.air && at && at.flip) ? (at.flipRot || 0) * Math.PI / 180 : 0
            const railSide = s.grind ? (s.grind.side || 0) : 0   // #4675: the hand follows the rail's side
            if (grab && reach) grabArmTargets(targets, D, reach, lead, flipRad, grab, gripT, railSide)
            // #4643 — facing diagnostics for grindriderface: which grammar side
            // this stance rides (lead arm index + the trail leg the push kicks).
            hero.diag = { clip: clipName, lead, reach, kick: lead === 0 ? 'leg-right' : 'leg-left', push, rail: railSide, stride }   // #9474 — the stride the cycle rides, observable by any harness leg
            const a = ghost ? 0.36 : 0.34
            for (const name of Object.keys(targets)) {
                const b = bones[name]
                if (!b) continue
                const tg = targets[name]
                if (tg.p) { tmpP.set(tg.p[0], tg.p[1], tg.p[2]); b.position.lerp(tmpP, a) }
                if (tg.q) { tmpQ.set(tg.q[0], tg.q[1], tg.q[2], tg.q[3]); b.quaternion.slerp(tmpQ, a) }
            }
            // #4359 weldBoots: soles chase the deck's own attitude (the bake
            // has no ankle joints, so the shoes carry the weld themselves).
            const wq = weldBoots(D)
            tmpQ.set(wq[0], wq[1], wq[2], wq[3])
            for (const sh of rig.heroShoes || []) sh.quaternion.slerp(tmpQ, a)
        }
        return true
    }).catch((e) => {
        console.error('[grindcity] skater rider load failed:', e)
        rig.heroFailed = true
        if (import.meta.env && import.meta.env.DEV && typeof window !== 'undefined') {
            window.__skater = { ok: false, error: String(e && e.message || e) }
        }
        return false
    })
}
