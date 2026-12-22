// TIDEBELL LAB · NELL — the last dry letter.
// An older island postwoman: wide straw hat over a silver bun, rust coat,
// satchel on the hip, and the one letter that must not get wet.
// The story is told only through form and movement —
//   walk: brisk steps in place into a headwind (1 s loop, two steps),
//   idle: a 4 s breath where she spots a raindrop, looks up, then covers
//         the letter with her free hand and tucks it in before settling.
// pose(t, mode) is absolute: every transform is a pure function of elapsed
// seconds, so it can seek, switch modes and never accumulates.
// Built from the Tidebell modelling kit (vertex-coloured clay) + one shared
// standard-lit material. No textures, no randomness, no timers, no DOM.
import * as THREE from 'three'
import { Kit } from '../../src/games/Tidebell/kit.js'

const TAU = Math.PI * 2
const HIP = 0.5 // hip height; soles rest at y=0, hat crown tops out near 1.18

// the warm clay palette — Tidebell's hand-shaped world
const COAT = 0xc2603c, COAT_DARK = 0xa8492c // rust wool, hem a shade darker
const TROUSER = 0x77543c, SHOE = 0x46301f // warm brown, dark leather
const SKIN = 0xeab688, SKIN_D = 0xd99a6c, HAIR = 0xd9d5cd, EYE = 0x33241c
const STRAW = 0xe9cd92, BAND = 0xa8452c, CREAM = 0xf3e6c8
const PAPER = 0xfbf4e4, PAPER_E = 0xe4d7ba, WAX = 0xb3402a
const LEATHER = 0x8a5a34, LEATHER_D = 0x6e4527, BRASS = 0xd9a441

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const sm = (x) => { x = clamp01(x); return x * x * (3 - 2 * x) }
// a story beat: rises a→b, holds, falls c→d — the idle's notice-and-protect
const win = (s, a, b, c, d) => sm((s - a) / (b - a)) * (1 - sm((s - c) / (d - c)))

export function makeIslander() {
    const clay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 })
    const mesh = (kit) => new THREE.Mesh(kit.geo(), clay)
    const group = (parent, p, r) => {
        const g = new THREE.Group(); g.position.set(p[0], p[1], p[2])
        if (r) g.rotation.set(r[0], r[1], r[2])
        parent.add(g); return g
    }

    // ---- rig ----------------------------------------------------------------
    const root = new THREE.Group() // stationary; +Y up, +Z forward, soles at y=0
    const body = group(root, [0, HIP, 0]) // hips: lean, bob, curl live here
    const skirt = group(body, [0, 0.12, 0]) // coat skirt flutters from the waist
    const head = group(body, [0, 0.435, 0]) // neck: the notice, the bow
    const hat = group(head, [0, 0.115, 0], [-0.04, 0, 0.07]) // jaunty tilt, fixed
    const armL = group(body, [-0.15, 0.36, 0.01]) // cradles the letter — barely moves
    const armR = group(body, [0.15, 0.36, 0.01]) // free arm: pumps, then covers
    const satchel = group(body, [0.155, 0.0, -0.015], [0, 0, -0.12]) // slaps the hip
    const scarf = group(body, [0, 0.36, -0.05]) // tail streams in the wind
    const legL = group(body, [-0.075, 0, 0]), kneeL = group(legL, [0, -0.225, 0])
    const legR = group(body, [0.075, 0, 0]), kneeR = group(legR, [0, -0.225, 0])

    // ---- torso: chest, belly, collar, the satchel strap ----------------------
    const torsoK = new Kit()
    torsoK.ball(COAT, [0, 0.24, 0.01], [0.16, 0.18, 0.14], { j: 0.02 })
    torsoK.ball(COAT, [0, 0.1, 0], [0.145, 0.12, 0.125], { j: 0.02 })
    torsoK.cyl(CREAM, [0, 0.375, 0.015], 0.075, 0.085, 0.05, { d: 14 })
    torsoK.tube(LEATHER_D, [[-0.1, 0.36, 0.06], [-0.02, 0.26, 0.12], [0.08, 0.14, 0.08], [0.15, 0.04, 0]], 0.014, { n: 10, d: 6 })
    const torso = mesh(torsoK)
    body.add(torso)

    // ---- coat skirt: a bell to mid-calf, hem darker, hand-lumpy --------------
    const skirtK = new Kit()
    skirtK.lathe(COAT_DARK, [0, 0, 0], [[0.215, -0.38], [0.205, -0.32], [0.175, -0.2], [0.15, -0.08], [0.135, 0.02]], { d: 18, j: 0.016, top: COAT })
    skirt.add(mesh(skirtK))

    // ---- head: nose, eyes, soft brows, the silver bun ------------------------
    const headK = new Kit()
    headK.ball(SKIN, [0, 0.085, 0.005], [0.093, 0.098, 0.092], { j: 0.014 })
    headK.ball(SKIN_D, [0, 0.072, 0.093], [0.02, 0.024, 0.026]) // nose — reads in profile
    headK.ball(EYE, [-0.037, 0.1, 0.082], 0.011, { d: 8 })
    headK.ball(EYE, [0.037, 0.1, 0.082], 0.011, { d: 8 })
    headK.ball(HAIR, [-0.037, 0.124, 0.082], [0.017, 0.006, 0.008], { d: 8 }) // gentle brows
    headK.ball(HAIR, [0.037, 0.124, 0.082], [0.017, 0.006, 0.008], { d: 8 })
    headK.ball(HAIR, [0, 0.105, -0.082], [0.05, 0.046, 0.044], { j: 0.05 }) // the bun
    head.add(mesh(headK))

    // ---- hat: wide wobbly straw brim, crown, rust band -----------------------
    const hatK = new Kit()
    hatK.ball(STRAW, [0, 0, 0], [0.19, 0.021, 0.19], { j: 0.025 })
    hatK.ball(STRAW, [0, 0.055, -0.005], [0.1, 0.072, 0.1], { j: 0.02 })
    hatK.torus(BAND, [0, 0.022, 0], 0.098, 0.016, { d: 6, n: 18, r: [Math.PI / 2, 0, 0] })
    hat.add(mesh(hatK))

    // ---- left arm: braced around the letter, held high on the chest ----------
    const armLK = new Kit()
    armLK.tube(COAT, [[0, 0.02, 0], [-0.02, -0.08, 0.05], [0.06, -0.125, 0.11], [0.115, -0.135, 0.135]], 0.037, { n: 10, d: 7 })
    armLK.ball(SKIN, [0.12, -0.135, 0.145], [0.036, 0.032, 0.04])
    armL.add(mesh(armLK))
    // the last dry letter — the brightest thing on her, wax-sealed
    const letterK = new Kit()
    letterK.box(PAPER, [0.125, -0.125, 0.16], [0.085, 0.056, 0.01], { b: 0.06, r: [-0.25, 0.1, 0.12] })
    letterK.box(PAPER_E, [0.125, -0.108, 0.163], [0.085, 0.016, 0.011], { b: 0.05, r: [-0.25, 0.1, 0.12] })
    letterK.ball(WAX, [0.126, -0.122, 0.168], 0.011, { d: 8 })
    armL.add(mesh(letterK))

    // ---- right arm: hangs with a soft bend — pumps on the walk, covers on idle
    const armRK = new Kit()
    armRK.tube(COAT, [[0, 0.02, 0], [0.025, -0.09, 0.01], [0.035, -0.17, 0.05]], 0.037, { n: 10, d: 7 })
    armRK.ball(SKIN, [0.036, -0.185, 0.06], [0.036, 0.034, 0.038])
    armR.add(mesh(armRK))

    // ---- satchel: the post bag, flap and brass -------------------------------
    const satK = new Kit()
    satK.box(LEATHER, [0, 0, 0], [0.125, 0.115, 0.085], { b: 0.25 })
    satK.box(LEATHER_D, [0, 0.045, 0.005], [0.13, 0.05, 0.09], { b: 0.2, r: [0.1, 0, 0] })
    satK.box(BRASS, [0, 0.008, 0.048], [0.022, 0.026, 0.012], { b: 0.3 })
    satchel.add(mesh(satK))

    // ---- scarf tail: cream, streams back in the wind -------------------------
    const scarfK = new Kit()
    scarfK.ball(CREAM, [0, 0, -0.01], [0.045, 0.04, 0.04])
    scarfK.tube(CREAM, [[0, 0, 0], [0, -0.05, -0.08], [0, -0.11, -0.14]], 0.024, { n: 8, d: 6 })
    scarf.add(mesh(scarfK))

    // ---- legs: trouser thighs, shins, big dark shoes -------------------------
    const legK = () => {
        const thigh = new Kit()
        thigh.cyl(TROUSER, [0, -0.11, 0], 0.052, 0.072, 0.23, { d: 10 })
        const shin = new Kit()
        shin.cyl(TROUSER, [0, -0.11, 0], 0.042, 0.05, 0.22, { d: 10 })
        shin.box(SHOE, [0, -0.24, 0.015], [0.078, 0.06, 0.115], { b: 0.22 })
        shin.ball(SHOE, [0, -0.247, 0.062], [0.036, 0.026, 0.04]) // round toe
        return [thigh, shin]
    }
    const [thighKL, shinKL] = legK(), [thighKR, shinKR] = legK()
    legL.add(mesh(thighKL)); kneeL.add(mesh(shinKL))
    legR.add(mesh(thighKR)); kneeR.add(mesh(shinKR))

    // ---- the two lives -------------------------------------------------------
    const legs = [[legL, kneeL], [legR, kneeR]] // phase-walked below, no allocs
    const A = 0.4 // thigh sweep — two strides a second match the stage's -0.8 u/s

    const pose = (t, mode) => {
        t = Number.isFinite(t) ? t : 0
        if (mode === 'walk') {
            const w = ((t % 1) + 1) % 1
            // legs: stance sweeps front→back, swing lifts the foot home
            for (let i = 0; i < 2; i++) {
                const ph = (w + i * 0.5) % 1
                let thigh, bend
                if (ph < 0.5) { thigh = -A * Math.cos(TAU * ph); bend = 0.07 * (1 - Math.cos(2 * TAU * ph)) }
                else { const q = (ph - 0.5) * 2; thigh = A * Math.cos(Math.PI * q); bend = 0.8 * Math.sin(Math.PI * q) }
                legs[i][0].rotation.x = thigh
                legs[i][1].rotation.x = bend
            }
            // brisk into the wind: lean held, body vaults over the planted leg
            body.rotation.x = 0.17 + 0.012 * Math.sin(2 * TAU * w)
            body.rotation.z = 0.02 * Math.cos(TAU * w)
            body.position.y = HIP + 0.005 * Math.cos(2 * TAU * (w - 0.25))
            // the free arm pumps; the letter arm stays braced around the letter
            armR.rotation.x = -0.06 - 0.42 * Math.cos(TAU * w)
            armR.rotation.y = 0
            armR.rotation.z = 0.1 + 0.05 * Math.sin(TAU * w)
            armL.rotation.x = -0.04 - 0.03 * Math.cos(TAU * w)
            armL.rotation.y = 0
            armL.rotation.z = -0.06
            // head stays level against the lean; the hat gets buffeted
            head.rotation.x = -0.1 - 0.02 * Math.sin(2 * TAU * w)
            head.rotation.y = 0.04 * Math.cos(TAU * w)
            head.rotation.z = 0
            hat.rotation.x = -0.04 + 0.05 * Math.sin(2 * TAU * w + 1.2)
            torso.scale.set(1 + 0.005 * Math.sin(2 * TAU * w), 1 + 0.008 * Math.sin(2 * TAU * w), 1 + 0.005 * Math.sin(2 * TAU * w))
            // headwind: hem streams back and flaps with every step
            skirt.rotation.x = 0.11 + 0.055 * Math.sin(2 * TAU * w + 0.4) + 0.02 * Math.sin(3 * TAU * w + 2)
            scarf.rotation.x = 0.55 + 0.28 * Math.sin(2 * TAU * w + 0.9) + 0.08 * Math.sin(5 * TAU * w)
            scarf.rotation.z = 0.12 * Math.sin(3 * TAU * w + 1.1)
            satchel.rotation.z = -0.12 + 0.05 * Math.sin(2 * TAU * w + 2.2)
            return
        }
        // idle — one slow breath per 4 s, and a story inside it
        const s = ((t % 4) + 4) % 4
        const br = Math.sin(Math.PI * s / 2) // the breath
        const n1 = win(s, 0.8, 1.3, 1.7, 2.15) // she spots the raindrop
        const p1 = win(s, 1.85, 2.35, 3.05, 3.55) // she covers the letter, tucks, settles
        // chest rises with the breath; the stance is a settled, upright wait
        torso.scale.set(1 + 0.006 * br, 1 + 0.014 * br, 1 + 0.006 * br)
        body.rotation.x = 0.02 + 0.012 * br - 0.05 * n1 + 0.1 * p1
        body.rotation.z = 0.022 * Math.sin(Math.PI * s / 2 + 0.6)
        body.position.y = HIP
        legL.rotation.x = 0.012 * br; legR.rotation.x = -0.012 * br
        kneeL.rotation.x = 0; kneeR.rotation.x = 0
        // look up at the sky, then bow over the letter as the hand sweeps across
        head.rotation.x = -0.24 * n1 + 0.36 * p1 + 0.012 * br
        head.rotation.y = 0.12 * n1 - 0.04 * p1
        head.rotation.z = 0.02 * (1 - p1) * Math.sin(Math.PI * s / 2 + 0.6)
        hat.rotation.x = -0.04 - 0.06 * n1 + 0.05 * p1
        // the free hand crosses the chest and covers the letter; the letter arm tucks
        armR.rotation.x = -0.05 + 0.02 * br - 0.55 * p1
        armR.rotation.y = 0.45 * p1
        armR.rotation.z = -0.08 - 0.8 * p1
        armL.rotation.x = -0.04 + 0.14 * p1
        armL.rotation.z = -0.06 - 0.12 * p1
        // the coat hugs in around the letter; a light breeze plays the scarf
        skirt.rotation.x = -0.015 * p1 + 0.008 * br
        scarf.rotation.x = 0.14 + 0.08 * Math.sin(TAU * s / 2 + 0.5) + 0.03 * Math.sin(TAU * s + 1.2)
        scarf.rotation.z = 0.07 * Math.sin(TAU * s / 2 + 1.4)
        satchel.rotation.z = -0.12 + 0.015 * br
    }

    pose(0, 'idle')
    return { root, pose }
}