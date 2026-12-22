// TIDEBELL · NELL on the pier — "the last dry letter."
//
// One file, no assets: every shape is clay from the Tidebell kit (colour lives
// in vertices; the stage's light does the rest). pose(t, mode) is absolute —
// every joint is derived from elapsed seconds, so it can seek, switch modes and
// never accumulates. +Z is Nell's forward, soles rest at y=0, she stands about
// 1.14 units tall. No timers, no randomness, no DOM, no globals touched.
import * as THREE from 'three'
import { Kit, clay } from '../../src/games/Tidebell/kit.js'

// palette — a few bold shapes over seams and buttons
const OCHRE = 0xc9873a     // triangular rain cape, sou'wester dome
const OCHRE_D = 0xa5692c   // collar, hat brim
const SKIN = 0xeac39c
const CHEEK = 0xe0a87e
const DARK = 0x26180f      // sparse dark eyes
const SILVER = 0xd9d6cc    // swept tuft under the hat
const PETROL = 0x1e4b4f    // heavy satchel, low on one hip
const PETROL_D = 0x153a3d  // flap, strap
const CREAM = 0xf5ecd6     // the letter — the pale focal point
const VERM = 0xc93a20      // oversized seal
const BOOT = 0x4a3222
const TROUSER = 0x2c5257
const MITTEN = 0x6b4326

const TAU = Math.PI * 2
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const ss = (a, b, x) => { const t = clamp01((x - a) / (b - a || 1e-6)); return t * t * (3 - 2 * t) }
const mod = (x, m) => ((x % m) + m) % m
const v3 = (x, y, z) => new THREE.Vector3(x, y, z)
const DOWN = v3(0, -1, 0)

// walk constants — pier speed 0.8 u/s, 1 s cycle, sole planted 56% of it
const PLANT = 0.56
const REACH = 0.8 * PLANT / 2   // 0.224: a planted foot slides ±REACH about centre
const LIFT = 0.095              // recovery lift

// two-bone aim for the free arm, in torso space: shoulder + elbow point at a
// target; the elbow bulges away from `bias` (out and back for a right arm)
const _d = v3(), _u = v3(), _f = v3(), _n = v3(), _w = v3(), _q = new THREE.Quaternion()
function aimArm(shoulder, elbow, pivot, target, a1, a2, bias) {
    _d.copy(target).sub(pivot)
    const L = Math.min(_d.length(), a1 + a2 - 1e-4)
    _d.normalize()
    const cos2 = Math.max(-1, Math.min(1, (L * L - a1 * a1 - a2 * a2) / (2 * a1 * a2)))
    const phi = 0.5 * Math.acos(cos2)
    _w.copy(bias).addScaledVector(_d, -bias.dot(_d))
    if (_w.lengthSq() < 1e-6) _w.set(1, 0, 0)
    _w.normalize()
    _n.crossVectors(_d, _w).normalize()
    _u.copy(_d).applyAxisAngle(_n, phi)    // upper arm tilts toward the elbow side
    _f.copy(_d).applyAxisAngle(_n, -phi)   // forearm folds back onto the target
    shoulder.quaternion.setFromUnitVectors(DOWN, _u)
    elbow.quaternion.copy(shoulder.quaternion).invert().multiply(_q.setFromUnitVectors(DOWN, _f))
}

export function makeIslander() {
    const root = new THREE.Group()
    root.name = 'nell'
    // one shared clay material — light for a phone
    const clayMat = clay({ peek: false, rough: 0.8, rim: 0.18 })
    const mesh = (kit) => new THREE.Mesh(kit.geo(), clayMat)

    // ---- torso unit (cape, shoulders, letter, strap, holding arm) ----
    // built in waist-local space; torsoG sits at world y 0.44
    const torso = mesh(new Kit()
        .cone(OCHRE, [0, 0.15, 0], 0.25, 0.42, { d: 16, j: 0.055 })          // triangular rain cape
        .ball(OCHRE, [0, 0.315, 0.005], [0.15, 0.11, 0.13], { d: 14, j: 0.04 }) // shoulders
        .torus(OCHRE_D, [0, 0.335, 0.015], 0.095, 0.034, { d: 8, n: 16, r: [1.35, 0, 0] }) // collar
        // the letter, held diagonally against the chest, seal to the three-quarter view
        .box(CREAM, [-0.01, 0.16, 0.16], [0.17, 0.115, 0.02], { r: [0, 0.5, -0.3], b: 0.06 })
        .ball(VERM, [-0.004, 0.157, 0.172], 0.028, { d: 12 })                // oversized vermilion seal
        // satchel strap over the right shoulder
        .tube(PETROL_D, [[0.09, 0.33, 0.06], [0.18, 0.18, 0.09], [0.205, 0.06, 0.02]], 0.015, { n: 10, d: 6 })
        // left arm, steady: it carries the letter and never lets go
        .tube(OCHRE, [[-0.16, 0.30, 0.02], [-0.15, 0.18, 0.13], [-0.09, 0.135, 0.18]], 0.034, { n: 10, d: 7 })
        .ball(MITTEN, [-0.085, 0.125, 0.19], [0.042, 0.046, 0.045], { d: 10 }))

    // ---- head (neck-local; headG sits at world y 0.80) ----
    const head = mesh(new Kit()
        .cyl(SKIN, [0, 0.005, 0], 0.05, 0.046, 0.09, { d: 10 })
        .ball(SKIN, [0, 0.115, 0.012], [0.115, 0.125, 0.108], { d: 16, j: 0.03 })
        .ball(CHEEK, [0.055, 0.075, 0.08], 0.047, { d: 10 })   // rounded cheeks
        .ball(CHEEK, [-0.055, 0.075, 0.08], 0.047, { d: 10 })
        .ball(SKIN, [0, 0.042, 0.088], [0.036, 0.03, 0.03], { d: 8 })  // determined chin
        .ball(DARK, [0.046, 0.135, 0.096], [0.013, 0.016, 0.01], { d: 8 })   // sparse dark eyes
        .ball(DARK, [-0.046, 0.135, 0.096], [0.013, 0.016, 0.01], { d: 8 })
        .ball(CHEEK, [0, 0.104, 0.112], [0.019, 0.022, 0.02], { d: 8 })
        .ball(SILVER, [0, 0.155, -0.09], [0.05, 0.034, 0.075], { d: 10, r: [0.35, 0, 0] })  // swept tuft
        .ball(SILVER, [0.035, 0.12, -0.115], [0.028, 0.022, 0.05], { d: 8, r: [0.5, 0, 0.2] }))

    // ---- sou'wester, tilted back against the wind ----
    const hat = mesh(new Kit()
        .cyl(OCHRE_D, [0, 0.012, 0.005], 0.185, 0.175, 0.022, { d: 18 })
        .ball(OCHRE_D, [0, 0.008, 0.135], [0.125, 0.016, 0.085], { d: 12, r: [-0.15, 0, 0] }) // long front brim
        .ball(OCHRE, [0, 0.06, -0.005], [0.105, 0.085, 0.105], { d: 14, j: 0.05 }))

    // ---- satchel (bagG pivots at the hip so it can trail the body) ----
    const bag = mesh(new Kit()
        .box(PETROL, [0.02, -0.055, 0.025], [0.135, 0.155, 0.105], { b: 0.22, r: [0.06, 0, 0.04] })
        .box(PETROL_D, [0.02, -0.005, 0.06], [0.14, 0.075, 0.035], { b: 0.25, r: [0.15, 0, 0.04] }))

    // ---- legs (hip-local; sole reaches y −0.42 so the boot lands on 0) ----
    const legGeo = () => new Kit()
        .cyl(TROUSER, [0, -0.19, 0], 0.062, 0.052, 0.36, { d: 10 })
        .box(BOOT, [0, -0.3725, 0.03], [0.115, 0.095, 0.21], { b: 0.3 })
        .geo()

    // ---- free arm: shoulder group → elbow group → mitten ----
    const upperGeo = new Kit().cyl(OCHRE, [0, -0.08, 0.005], 0.042, 0.036, 0.17, { d: 8 }).geo()
    const foreGeo = new Kit()
        .cyl(OCHRE, [0, -0.075, 0.01], 0.036, 0.03, 0.16, { d: 8 })
        .ball(MITTEN, [0, -0.165, 0.018], [0.042, 0.05, 0.045], { d: 10 })
        .geo()

    const torsoG = new THREE.Group(); torsoG.position.set(0, 0.44, 0); torsoG.add(mesh(torso))
    const headG = new THREE.Group(); headG.position.set(0, 0.36, 0)
    const hatG = new THREE.Group(); hatG.position.set(0, 0.195, 0.005); hatG.rotation.x = -0.13
    hatG.add(mesh(hat))
    headG.add(mesh(head), hatG)
    const bagG = new THREE.Group(); bagG.position.set(0.19, 0.04, -0.01); bagG.add(mesh(bag))
    const armG = new THREE.Group(); armG.position.set(0.16, 0.30, 0.02)
    armG.add(new THREE.Mesh(upperGeo, clayMat))
    const elbowG = new THREE.Group(); elbowG.position.set(0, -0.16, 0.008)
    elbowG.add(new THREE.Mesh(foreGeo, clayMat))
    armG.add(elbowG)
    torsoG.add(headG, bagG, armG)
    const legR = new THREE.Group(); legR.position.set(0.075, 0.42, 0); legR.add(new THREE.Mesh(legGeo(), clayMat))
    const legL = new THREE.Group(); legL.position.set(-0.075, 0.42, 0); legL.add(new THREE.Mesh(legGeo(), clayMat))
    root.add(torsoG, legR, legL)

    // free-hand targets in torso space: rest hangs with air between mitten and
    // coat; the roof sweeps in over the envelope
    const restT = v3(0.235, 0.005, 0.115)
    const roofT = v3(-0.005, 0.26, 0.165)
    const pivot = v3(0.16, 0.30, 0.02)
    const bias = v3(0.8, -0.5, -0.3)
    const tgt = v3()

    function pose(time, mode = 'idle') {
        const t = Math.max(0, time)
        const walk = mode === 'walk'
        const u = mod(t, 4)     // idle loop
        const ph = mod(t, 1)    // walk cycle
        const br = Math.sin(TAU * t / 2)  // breath — 2 s, so it returns to frame zero on the 4 s idle

        if (walk) {
            // two steps in place; the stage moves the ground at −0.8 u/s
            const foot = (p) => {
                if (p < PLANT) return [REACH - 0.8 * p, 0, 0]  // planted: sole flat, sliding backwards at pier speed
                const s = (p - PLANT) / (1 - PLANT)
                return [-REACH + 2 * REACH * ss(0, 1, s), LIFT * Math.sin(Math.PI * s), 0.2 * Math.sin(Math.PI * s)]
            }
            const [zR, yR, rR] = foot(ph)
            const [zL, yL, rL] = foot(mod(ph + 0.5, 1))
            legR.position.set(0.075, 0.42 + yR, zR); legR.rotation.x = rR
            legL.position.set(-0.075, 0.42 + yL, zL); legL.rotation.x = rL
            // dip at contact, weight transfer toward the planted foot, lean from the ankles
            const pL = mod(ph + 0.5, 1)
            const mR = Math.min(ph, 1 - ph), mL = Math.min(pL, 1 - pL)
            const dip = Math.exp(-(mR * mR) / 0.016) + Math.exp(-(mL * mL) / 0.016)
            torsoG.position.set(0.026 * Math.cos(TAU * (ph - 0.28)), 0.44 - 0.017 * dip, 0)
            torsoG.rotation.x = 0.115
            headG.rotation.x = -0.06
            // the bag trails the body by 90 ms
            const phL = mod(t - 0.09, 1)
            bagG.rotation.x = 0.1 + 0.22 * Math.sin(TAU * phL - 1.9)
            bagG.rotation.z = 0
            // letter steady (baked); the free arm swings, mitten clear of the coat
            tgt.set(restT.x, restT.y + 0.008 * Math.sin(TAU * ph), restT.z + 0.06 * Math.sin(TAU * ph + Math.PI))
            aimArm(armG, elbowG, pivot, tgt, 0.16, 0.17, bias)
        } else {
            // ---- idle, 4 s — the stillness tells the story ----
            const up = ss(0.88, 1.04, u)                              // eyes and chin flick up
            const down = ss(1.28, 1.6, u)                             // look down to check the seal
            const roof = ss(1.09, 1.38, u) * (1 - ss(2.48, 3.48, u))  // the free hand becomes a little roof
            const relax = ss(2.48, 3.48, u)
            torsoG.position.set(0.006 * Math.sin(TAU * u / 4 + 1.2), 0.44 + 0.007 * br, 0)
            torsoG.rotation.x = 0.05
            headG.rotation.x = -0.02 + (-0.11 * up * (1 - down) + 0.135 * down * (1 - relax)) + 0.004 * br
            // feet planted, weight settled
            legR.position.set(0.075, 0.42, 0.02); legR.rotation.x = 0.02
            legL.position.set(-0.075, 0.42, -0.02); legL.rotation.x = -0.01
            // the satchel settles with the breath
            bagG.rotation.x = 0.06 + 0.03 * Math.sin(TAU * u / 4 + 0.7)
            bagG.rotation.z = 0.02 * br
            // free hand: late sweep into a roof over the envelope, then home
            tgt.lerpVectors(restT, roofT, roof)
            tgt.z += 0.01 * br * (1 - roof)
            aimArm(armG, elbowG, pivot, tgt, 0.16, 0.17, bias)
        }
    }

    pose(0, 'idle')
    return { root, pose }
}