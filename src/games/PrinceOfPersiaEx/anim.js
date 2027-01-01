// anim.js — the animation system of PRINCE OF PERSIA EX. This is the #7243
// ask's centre: "the biggest animation jump on the shelf". The prince is a
// procedural skeleton driven by keyframed pose tables; every clip is
// in-betweened with per-joint easing, so motion is fluid between keys rather
// than stepped through frames (the 1989 original's rotoscope fluidity, in
// code). Secondary motion rides on top: the crimson sash and the beard are
// verlet chains anchored to the body, trailed by its velocity and a gentle
// wind — deterministic (the wind is tick arithmetic, never a random source).
//
// Angle convention: every joint angle is radians; 0 = the segment hangs
// straight down; positive swings it FORWARD (toward facing). Elbows and knees
// bend only their way (elbow forward, knee backward). hipY is a root offset
// in px (+ = down); lean tilts the torso (+ = forward).
//
// Pure math — no DOM — so the Node harness can pin it.

import { CFG } from './sim.js'

export const JOINTS = ['hipY', 'lean', 'head', 'shL', 'elL', 'shR', 'elR', 'hipL', 'knL', 'hipR', 'knR']

const DEFAULT_POSE = {
    hipY: 0, lean: 0.03, head: 0,
    shL: 0.08, elL: 0.12, shR: -0.06, elR: 0.1,
    hipL: 0.04, knL: 0.06, hipR: -0.04, knR: 0.06,
}

const EASE = {
    linear: (u) => u,
    smooth: (u) => u * u * (3 - 2 * u),
    out: (u) => 1 - (1 - u) * (1 - u),
    in: (u) => u * u,
}

// ---- pose tables -----------------------------------------------------------
// Each key is a partial pose at normalized time t; missing joints carry over
// from the previous key (resolved once at module load). `dur` is in ticks;
// `loop` clips cycle, one-shots hold their last key.

const RAW_CLIPS = {
    idle: {
        dur: 140, loop: true,
        keys: [
            { t: 0, p: { hipY: 0, shL: 0.08, shR: -0.06, head: 0.02 } },
            { t: 0.5, p: { hipY: 1.4, shL: 0.14, shR: 0.02, head: -0.02 }, ease: 'smooth' },
            { t: 1, p: { hipY: 0, shL: 0.08, shR: -0.06, head: 0.02 } },
        ],
    },
    walk: {
        dur: 36, loop: true,
        keys: [
            { t: 0, p: { hipL: 0.42, knL: 0.12, hipR: -0.3, knR: 0.3, shL: -0.22, shR: 0.2, lean: 0.06, hipY: 0 } },
            { t: 0.25, p: { hipL: 0.05, knL: 0.5, hipR: 0.08, knR: 0.1, shL: 0, shR: 0, lean: 0.06, hipY: 1.1 }, ease: 'smooth' },
            { t: 0.5, p: { hipL: -0.3, knL: 0.3, hipR: 0.42, knR: 0.12, shL: 0.2, shR: -0.22, lean: 0.06, hipY: 0 } },
            { t: 0.75, p: { hipL: 0.08, knL: 0.1, hipR: 0.05, knR: 0.5, shL: 0, shR: 0, lean: 0.06, hipY: 1.1 }, ease: 'smooth' },
            { t: 1, p: { hipL: 0.42, knL: 0.12, hipR: -0.3, knR: 0.3, shL: -0.22, shR: 0.2, lean: 0.06, hipY: 0 } },
        ],
    },
    run: {
        dur: 26, loop: true,
        keys: [
            { t: 0, p: { hipL: 0.8, knL: 0.2, hipR: -0.55, knR: 0.5, shL: -0.9, elL: 0.7, shR: 0.95, elR: 0.8, lean: 0.24, head: -0.1, hipY: 0 } },
            { t: 0.25, p: { hipL: 0.1, knL: 1.5, hipR: 0.15, knR: 0.3, shL: -0.2, elL: 0.9, shR: 0.3, elR: 1.0, lean: 0.26, hipY: 2.4 }, ease: 'out' },
            { t: 0.5, p: { hipL: -0.55, knL: 0.5, hipR: 0.8, knR: 0.2, shL: 0.95, elL: 0.8, shR: -0.9, elR: 0.7, lean: 0.24, head: -0.1, hipY: 0 } },
            { t: 0.75, p: { hipL: 0.15, knL: 0.3, hipR: 0.1, knR: 1.5, shL: 0.3, elL: 1.0, shR: -0.2, elR: 0.9, lean: 0.26, hipY: 2.4 }, ease: 'out' },
            { t: 1, p: { hipL: 0.8, knL: 0.2, hipR: -0.55, knR: 0.5, shL: -0.9, elL: 0.7, shR: 0.95, elR: 0.8, lean: 0.24, head: -0.1, hipY: 0 } },
        ],
    },
    jumpRise: {
        dur: 16, loop: false,
        keys: [
            { t: 0, p: { hipL: 0.3, knL: 0.4, hipR: 0.15, knR: 0.3, shL: -0.4, elL: 0.5, shR: -0.55, elR: 0.6, lean: 0.16, hipY: -1 } },
            { t: 0.6, p: { hipL: 0.95, knL: 1.45, hipR: 0.55, knR: 1.05, shL: -0.75, elL: 0.45, shR: -0.9, elR: 0.55, lean: 0.1, hipY: -2 }, ease: 'out' },
            { t: 1, p: { hipL: 0.85, knL: 1.3, hipR: 0.5, knR: 0.95, shL: -0.7, elL: 0.5, shR: -0.85, elR: 0.6, lean: 0.12, hipY: -2 } },
        ],
    },
    fall: {
        dur: 44, loop: true,
        keys: [
            { t: 0, p: { hipL: -0.25, knL: 0.55, hipR: -0.05, knR: 0.3, shL: -0.65, elL: 0.55, shR: -0.85, elR: 0.65, lean: -0.06, head: 0.08, hipY: 0 } },
            { t: 0.5, p: { hipL: -0.15, knL: 0.45, hipR: -0.15, knR: 0.4, shL: -0.8, elL: 0.6, shR: -0.7, elR: 0.55, lean: -0.1, head: 0.12, hipY: 1.2 }, ease: 'smooth' },
            { t: 1, p: { hipL: -0.25, knL: 0.55, hipR: -0.05, knR: 0.3, shL: -0.65, elL: 0.55, shR: -0.85, elR: 0.65, lean: -0.06, head: 0.08, hipY: 0 } },
        ],
    },
    land: {
        dur: 14, loop: false,
        keys: [
            { t: 0, p: { hipY: 4, hipL: 0.6, knL: 1.2, hipR: 0.5, knR: 1.0, shL: 0.5, elL: 0.35, shR: 0.55, elR: 0.4, lean: 0.2, head: 0.1 } },
            { t: 0.4, p: { hipY: 9, hipL: 1.05, knL: 1.9, hipR: 0.9, knR: 1.7, shL: 0.75, elL: 0.5, shR: 0.8, elR: 0.55, lean: 0.32, head: 0.16 }, ease: 'out' },
            { t: 1, p: { hipY: 1, hipL: 0.15, knL: 0.3, hipR: 0.05, knR: 0.2, shL: 0.12, elL: 0.15, shR: 0.02, elR: 0.12, lean: 0.05, head: 0.02 } },
        ],
    },
    hang: {
        dur: 110, loop: true,
        keys: [
            { t: 0, p: { hipY: 0, lean: 0.05, head: -0.06, shL: 2.65, elL: 0.18, shR: 2.8, elR: 0.14, hipL: 0.14, knL: 0.3, hipR: -0.1, knR: 0.22 } },
            { t: 0.5, p: { hipY: 1.6, lean: -0.03, head: 0.04, shL: 2.7, elL: 0.15, shR: 2.75, elR: 0.17, hipL: -0.08, knL: 0.18, hipR: 0.12, knR: 0.3 }, ease: 'smooth' },
            { t: 1, p: { hipY: 0, lean: 0.05, head: -0.06, shL: 2.65, elL: 0.18, shR: 2.8, elR: 0.14, hipL: 0.14, knL: 0.3, hipR: -0.1, knR: 0.22 } },
        ],
    },
    climb: {
        dur: 26, loop: false,
        keys: [
            { t: 0, p: { hipY: 0, lean: 0.05, head: -0.06, shL: 2.65, elL: 0.18, shR: 2.8, elR: 0.14, hipL: 0.14, knL: 0.3, hipR: -0.1, knR: 0.22 } },
            { t: 0.35, p: { hipY: -3, lean: 0.28, head: 0.1, shL: 1.25, elL: 1.25, shR: 1.4, elR: 1.3, hipL: 1.3, knL: 2.0, hipR: 1.05, knR: 1.8 }, ease: 'in' },
            { t: 0.7, p: { hipY: -5, lean: 0.2, head: 0.04, shL: 0.7, elL: 0.9, shR: 0.85, elR: 0.95, hipL: 1.6, knL: 0.9, hipR: 0.5, knR: 1.3 }, ease: 'smooth' },
            { t: 1, p: { hipY: 0, lean: 0.04, head: 0, shL: 0.1, elL: 0.14, shR: 0.0, elR: 0.12, hipL: 0.1, knL: 0.12, hipR: -0.06, knR: 0.1 }, ease: 'out' },
        ],
    },
    // ---- #13211: the swim and the pool's rim (the prince) -----------------------
    // swim is the 1989 stroke, on the sim's own clock (a loop — the water
    // holds him as long as he is in it): the arms alternate their sweep (one
    // forward-down, one recovering back), the legs flutter at half the gait's
    // amplitude (the water carries them), the torso leans a hair and the head
    // rides above the surface line. climbout is the rim beat, one shot on
    // CLIMBOUT_TICKS: hands hooked over the rim (the hang's own reach), the
    // pull in, the swing over — the climb clip's grammar, one arm's length.
    swim: {
        dur: 44, loop: true,
        keys: [
            { t: 0, p: { hipY: 0, lean: 0.12, head: -0.06, shL: 1.1, elL: 0.35, shR: -0.7, elR: 0.55, hipL: 0.25, knL: 0.35, hipR: -0.2, knR: 0.42 } },
            { t: 0.25, p: { hipY: 1.2, lean: 0.13, head: -0.04, shL: 0.3, elL: 0.5, shR: 0.2, elR: 0.45, hipL: 0.05, knL: 0.5, hipR: 0.05, knR: 0.25 }, ease: 'smooth' },
            { t: 0.5, p: { hipY: 0, lean: 0.12, head: -0.06, shL: -0.7, elL: 0.6, shR: 1.1, elR: 0.35, hipL: -0.2, knL: 0.42, hipR: 0.25, knR: 0.35 }, ease: 'smooth' },
            { t: 0.75, p: { hipY: 1.2, lean: 0.13, head: -0.04, shL: 0.2, elL: 0.45, shR: 0.3, elR: 0.5, hipL: 0.05, knL: 0.25, hipR: 0.05, knR: 0.5 }, ease: 'smooth' },
            { t: 1, p: { hipY: 0, lean: 0.12, head: -0.06, shL: 1.1, elL: 0.35, shR: -0.7, elR: 0.55, hipL: 0.25, knL: 0.35, hipR: -0.2, knR: 0.42 } },
        ],
    },
    climbout: {
        dur: 22, loop: false,
        keys: [
            { t: 0, p: { hipY: 0, lean: 0.05, head: -0.06, shL: 2.65, elL: 0.18, shR: 2.8, elR: 0.14, hipL: 0.14, knL: 0.3, hipR: -0.1, knR: 0.22 } },
            { t: 0.4, p: { hipY: -2, lean: 0.26, head: 0.08, shL: 1.3, elL: 1.2, shR: 1.45, elR: 1.25, hipL: 1.25, knL: 1.9, hipR: 1.0, knR: 1.7 }, ease: 'in' },
            { t: 0.72, p: { hipY: -4, lean: 0.18, head: 0.03, shL: 0.7, elL: 0.9, shR: 0.8, elR: 0.9, hipL: 1.5, knL: 0.85, hipR: 0.45, knR: 1.25 }, ease: 'smooth' },
            { t: 1, p: { hipY: 0, lean: 0.05, head: 0, shL: 0.1, elL: 0.14, shR: 0.0, elR: 0.12, hipL: 0.1, knL: 0.12, hipR: -0.06, knR: 0.1 }, ease: 'out' },
        ],
    },
    hurt: {
        dur: 18, loop: false,
        keys: [
            { t: 0, p: { hipY: 1, lean: -0.18, head: -0.16, shL: 0.9, elL: 0.5, shR: 1.15, elR: 0.55, hipL: 0.2, knL: 0.3, hipR: -0.15, knR: 0.25 } },
            { t: 0.45, p: { hipY: 3, lean: -0.3, head: -0.24, shL: 1.3, elL: 0.7, shR: 1.5, elR: 0.75, hipL: 0.35, knL: 0.5, hipR: -0.3, knR: 0.4 }, ease: 'out' },
            { t: 1, p: { hipY: 0.5, lean: -0.05, head: -0.04, shL: 0.3, elL: 0.2, shR: 0.35, elR: 0.22, hipL: 0.08, knL: 0.1, hipR: -0.05, knR: 0.08 } },
        ],
    },
    dieFall: {
        dur: 44, loop: false,
        keys: [
            { t: 0, p: { hipY: 0, lean: -0.2, head: -0.1, shL: -0.5, elL: 0.6, shR: -0.7, elR: 0.7, hipL: 0.2, knL: 0.3, hipR: 0.1, knR: 0.2 } },
            { t: 0.5, p: { hipY: 13, lean: 0.3, head: 0.4, shL: 1.7, elL: 0.3, shR: -1.1, elR: 0.5, hipL: 1.35, knL: 2.2, hipR: 0.7, knR: 1.9 }, ease: 'in' },
            { t: 1, p: { hipY: 19, lean: 0.5, head: 0.62, shL: 1.9, elL: 0.15, shR: -1.3, elR: 0.3, hipL: 1.5, knL: 2.4, hipR: 0.9, knR: 2.2 } },
        ],
    },
    dieTime: {
        dur: 44, loop: false,
        keys: [
            { t: 0, p: { hipY: 0, lean: 0.06, head: 0.1, shL: 0.1, elL: 0.2, shR: 0.05, elR: 0.18, hipL: 0.1, knL: 0.15, hipR: -0.05, knR: 0.1 } },
            { t: 0.55, p: { hipY: 8, lean: 0.12, head: 0.3, shL: 0.06, elL: 0.1, shR: 0.02, elR: 0.08, hipL: 0.35, knL: 1.1, hipR: 1.7, knR: 2.3 }, ease: 'smooth' },
            { t: 1, p: { hipY: 10, lean: 0.1, head: 0.42, shL: 0.04, elL: 0.06, shR: 0.0, elR: 0.05, hipL: 0.3, knL: 1.0, hipR: 1.8, knR: 2.4 }, ease: 'smooth' },
        ],
    },
    // ---- stage 2b: the second verb (the prince) --------------------------------
    // strike is the swing's whole arc on the sim's own clock (STRIKE_DUR
    // ticks, one shot): coil, slash through the hit window (STRIKE_HIT0..HIT1
    // elapsed = t 0.33..0.67), recover. The blade rides the near forearm, so
    // the pose IS the sword's trajectory.
    strike: {
        dur: 24, loop: false,
        keys: [
            { t: 0, p: { hipY: 1, lean: -0.15, head: -0.08, shL: -1.9, elL: 0.9, shR: 0.5, elR: 0.7, hipL: 0.3, knL: 0.4, hipR: -0.25, knR: 0.35 } },
            { t: 0.33, p: { hipY: 1, lean: 0.3, head: 0.06, shL: 1.35, elL: 0.15, shR: -0.6, elR: 0.5, hipL: 0.75, knL: 0.35, hipR: -0.5, knR: 0.55 }, ease: 'out' },
            { t: 0.55, p: { hipY: 0.5, lean: 0.34, head: 0.1, shL: 1.55, elL: 0.05, shR: -0.75, elR: 0.55, hipL: 0.8, knL: 0.3, hipR: -0.55, knR: 0.6 }, ease: 'smooth' },
            { t: 0.75, p: { hipY: 0.5, lean: 0.18, head: 0.04, shL: 0.9, elL: 0.4, shR: -0.3, elR: 0.4, hipL: 0.5, knL: 0.3, hipR: -0.3, knR: 0.4 }, ease: 'smooth' },
            { t: 1, p: { hipY: 0, lean: 0.06, head: 0, shL: 0.35, elL: 0.5, shR: -0.05, elR: 0.15, hipL: 0.1, knL: 0.12, hipR: -0.06, knR: 0.1 } },
        ],
    },
    // block is a stance, held as long as Up: sword vertical in front, weight
    // sunk, breathing. The parry is this pose meeting the guard's swing.
    block: {
        dur: 64, loop: true,
        keys: [
            { t: 0, p: { hipY: 1.5, lean: 0.08, head: -0.02, shL: 0.9, elL: 1.9, shR: 0.4, elR: 1.5, hipL: 0.35, knL: 0.5, hipR: -0.3, knR: 0.4 } },
            { t: 0.5, p: { hipY: 2.3, lean: 0.1, head: 0.02, shL: 0.96, elL: 1.95, shR: 0.45, elR: 1.55, hipL: 0.37, knL: 0.52, hipR: -0.32, knR: 0.42 }, ease: 'smooth' },
            { t: 1, p: { hipY: 1.5, lean: 0.08, head: -0.02, shL: 0.9, elL: 1.9, shR: 0.4, elR: 1.5, hipL: 0.35, knL: 0.5, hipR: -0.3, knR: 0.4 } },
        ],
    },
    // ---- stage 3 slice 1: the flasks (the prince) -------------------------------
    // drink is the 1989 story pose, on the sim's own clock (DRINK_TICKS, one
    // shot): the right arm folds the flask to the lips, the head tips back, a
    // long swallow, the arm comes down. It outranks the gait and never locks
    // the input — the rebuild drinks while it walks.
    drink: {
        dur: 26, loop: false,
        keys: [
            { t: 0, p: { hipY: 0.5, lean: 0.04, head: 0, shL: 0.1, elL: 0.14, shR: 0.5, elR: 0.8, hipL: 0.08, knL: 0.1, hipR: -0.06, knR: 0.1 } },
            { t: 0.28, p: { hipY: 0.5, lean: -0.02, head: -0.14, shL: 0.1, elL: 0.14, shR: 1.95, elR: 2.25, hipL: 0.08, knL: 0.1, hipR: -0.06, knR: 0.1 }, ease: 'out' },
            { t: 0.55, p: { hipY: 0.8, lean: -0.05, head: -0.2, shL: 0.12, elL: 0.16, shR: 2.05, elR: 2.35, hipL: 0.08, knL: 0.1, hipR: -0.06, knR: 0.1 }, ease: 'smooth' },
            { t: 0.8, p: { hipY: 0.5, lean: 0, head: -0.08, shL: 0.1, elL: 0.14, shR: 1.1, elR: 1.35, hipL: 0.08, knL: 0.1, hipR: -0.06, knR: 0.1 }, ease: 'smooth' },
            { t: 1, p: { hipY: 0.3, lean: 0.03, head: 0, shL: 0.08, elL: 0.12, shR: 0.1, elR: 0.25, hipL: 0.06, knL: 0.08, hipR: -0.05, knR: 0.08 } },
        ],
    },
    // ---- stage 2b: the guard ----------------------------------------------------
    // The guard shares the skeleton but not the soul: heavier, slower, and his
    // wind-up is the telegraph — the blade rises, HOLDS (the readable beat),
    // then falls exactly as the sim's hit window opens. guardWind's dur is
    // GUARD_WIND and guardPose feeds it the sim's own elapsed ticks, so the
    // slash and the blade are the same event.
    guardIdle: {
        dur: 90, loop: true,
        keys: [
            { t: 0, p: { hipY: 0, lean: 0.05, head: 0.02, shL: 0.5, elL: 1.2, shR: -0.15, elR: 0.35, hipL: 0.12, knL: 0.15, hipR: -0.1, knR: 0.12 } },
            { t: 0.5, p: { hipY: 1.3, lean: 0.04, head: -0.02, shL: 0.56, elL: 1.25, shR: -0.1, elR: 0.4, hipL: 0.1, knL: 0.13, hipR: -0.12, knR: 0.14 }, ease: 'smooth' },
            { t: 1, p: { hipY: 0, lean: 0.05, head: 0.02, shL: 0.5, elL: 1.2, shR: -0.15, elR: 0.35, hipL: 0.12, knL: 0.15, hipR: -0.1, knR: 0.12 } },
        ],
    },
    // #8250: the escort's standoff stance — the gallery etiquette's whole
    // lesson worn on the body: shield out past the prince's reach, sword low
    // and pointed at him, weight sunk and held. A guard wearing this reads as
    // HOLDING THE LINE from across the court; the patrol idle no longer has
    // to stand for it. Breathing is the same half-step as the guardIdle's.
    guardStand: {
        dur: 72, loop: true,
        keys: [
            { t: 0, p: { hipY: 2, lean: 0.12, head: 0.05, shL: 0.7, elL: 0.5, shR: 0.85, elR: 0.55, hipL: 0.42, knL: 0.55, hipR: -0.3, knR: 0.5 } },
            { t: 0.5, p: { hipY: 2.6, lean: 0.11, head: 0.04, shL: 0.74, elL: 0.52, shR: 0.88, elR: 0.58, hipL: 0.43, knL: 0.57, hipR: -0.31, knR: 0.52 }, ease: 'smooth' },
            { t: 1, p: { hipY: 2, lean: 0.12, head: 0.05, shL: 0.7, elL: 0.5, shR: 0.85, elR: 0.55, hipL: 0.42, knL: 0.55, hipR: -0.3, knR: 0.5 } },
        ],
    },
    guardWalk: {
        dur: 40, loop: true,
        keys: [
            { t: 0, p: { hipL: 0.36, knL: 0.14, hipR: -0.26, knR: 0.28, shL: 0.42, elL: 1.15, shR: 0.28, elR: 0.5, lean: 0.08, hipY: 0 } },
            { t: 0.25, p: { hipL: 0.05, knL: 0.42, hipR: 0.07, knR: 0.1, shL: 0.46, elL: 1.2, shR: 0.1, elR: 0.45, lean: 0.08, hipY: 1.2 }, ease: 'smooth' },
            { t: 0.5, p: { hipL: -0.26, knL: 0.28, hipR: 0.36, knR: 0.14, shL: 0.42, elL: 1.15, shR: -0.2, elR: 0.4, lean: 0.08, hipY: 0 } },
            { t: 0.75, p: { hipL: 0.07, knL: 0.1, hipR: 0.05, knR: 0.42, shL: 0.46, elL: 1.2, shR: 0.3, elR: 0.5, lean: 0.08, hipY: 1.2 }, ease: 'smooth' },
            { t: 1, p: { hipL: 0.36, knL: 0.14, hipR: -0.26, knR: 0.28, shL: 0.42, elL: 1.15, shR: 0.28, elR: 0.5, lean: 0.08, hipY: 0 } },
        ],
    },
    guardWind: {
        dur: 18, loop: false,
        keys: [
            { t: 0, p: { hipY: 1, lean: -0.08, head: -0.04, shL: -0.5, elL: 0.7, shR: 0.3, elR: 0.5, hipL: 0.25, knL: 0.35, hipR: -0.2, knR: 0.3 } },
            { t: 0.4, p: { hipY: 0, lean: -0.18, head: -0.1, shL: -2.3, elL: 0.35, shR: 0.5, elR: 0.6, hipL: 0.3, knL: 0.4, hipR: -0.25, knR: 0.35 }, ease: 'out' },
            { t: 0.62, p: { hipY: -0.5, lean: -0.22, head: -0.12, shL: -2.42, elL: 0.3, shR: 0.55, elR: 0.62, hipL: 0.32, knL: 0.42, hipR: -0.27, knR: 0.37 } },
            { t: 0.85, p: { hipY: 2, lean: 0.35, head: 0.08, shL: 1.5, elL: 0.1, shR: -0.7, elR: 0.55, hipL: 0.7, knL: 0.3, hipR: -0.55, knR: 0.5 }, ease: 'in' },
            { t: 1, p: { hipY: 1.5, lean: 0.3, head: 0.05, shL: 1.2, elL: 0.3, shR: -0.5, elR: 0.5, hipL: 0.55, knL: 0.3, hipR: -0.4, knR: 0.45 } },
        ],
    },
    guardStun: {
        dur: 28, loop: false,
        keys: [
            { t: 0, p: { hipY: 2, lean: -0.3, head: -0.25, shL: 1.2, elL: 0.6, shR: 1.4, elR: 0.7, hipL: 0.3, knL: 0.4, hipR: -0.25, knR: 0.35 } },
            { t: 0.5, p: { hipY: 4, lean: -0.42, head: -0.32, shL: 1.5, elL: 0.8, shR: 1.7, elR: 0.9, hipL: 0.5, knL: 0.6, hipR: -0.4, knR: 0.5 }, ease: 'out' },
            { t: 1, p: { hipY: 2, lean: -0.15, head: -0.1, shL: 0.6, elL: 0.8, shR: 0.7, elR: 0.85, hipL: 0.2, knL: 0.3, hipR: -0.15, knR: 0.28 } },
        ],
    },
    guardDie: {
        dur: 40, loop: false,
        keys: [
            { t: 0, p: { hipY: 3, lean: -0.35, head: -0.28, shL: 1.6, elL: 0.7, shR: 1.8, elR: 0.8, hipL: 0.35, knL: 0.45, hipR: -0.3, knR: 0.4 } },
            { t: 0.5, p: { hipY: 10, lean: 0.2, head: 0.3, shL: 1.2, elL: 0.5, shR: -0.9, elR: 0.4, hipL: 1.2, knL: 2.0, hipR: 0.8, knR: 1.7 }, ease: 'in' },
            { t: 1, p: { hipY: 16, lean: 0.55, head: 0.5, shL: 1.8, elL: 0.3, shR: -1.2, elR: 0.3, hipL: 1.4, knL: 2.3, hipR: 0.9, knR: 2.1 } },
        ],
    },
}

// resolve: fill every key's missing joints from the previous resolved pose
export const CLIPS = {}
for (const [name, clip] of Object.entries(RAW_CLIPS)) {
    let carry = { ...DEFAULT_POSE }
    CLIPS[name] = {
        dur: clip.dur,
        loop: clip.loop,
        keys: clip.keys.map((k) => {
            const full = {}
            for (const j of JOINTS) full[j] = k.p[j] ?? carry[j]
            carry = full
            return { t: k.t, p: full, ease: k.ease || 'smooth' }
        }),
    }
}

const lerp = (a, b, u) => a + (b - a) * u

export function sampleClip(name, tick) {
    const clip = CLIPS[name] || CLIPS.idle
    const t = clip.loop ? ((tick % clip.dur) + clip.dur) % clip.dur / clip.dur : Math.min(tick / clip.dur, 1)
    const keys = clip.keys
    let i = 0
    while (i < keys.length - 2 && keys[i + 1].t <= t) i++
    const k0 = keys[i]
    const k1 = keys[i + 1] || keys[i]
    const span = k1.t - k0.t
    const u = span <= 0 ? 0 : (t - k0.t) / span
    const e = (EASE[k1.ease] || EASE.smooth)(u)
    const pose = {}
    for (const j of JOINTS) pose[j] = lerp(k0.p[j], k1.p[j], e)
    return pose
}

function blendPoses(a, b, u) {
    const pose = {}
    for (const j of JOINTS) pose[j] = lerp(a[j], b[j], u)
    return pose
}

// ---- secondary motion: verlet chains ----------------------------------------

function makeChain(n, seg) {
    const nodes = []
    for (let i = 0; i < n; i++) nodes.push({ x: 0, y: 0, px: 0, py: 0 })
    return { nodes, seg }
}

function stepChain(chain, ax, ay, pvx, wind, gravity) {
    const { nodes, seg } = chain
    nodes[0].x = ax; nodes[0].y = ay
    nodes[0].px = ax; nodes[0].py = ay
    for (let i = 1; i < nodes.length; i++) {
        const nd = nodes[i]
        const vx = (nd.x - nd.px) * 0.88
        const vy = (nd.y - nd.py) * 0.88
        nd.px = nd.x; nd.py = nd.y
        // inertia: the chain trails the anchor's motion; wind is tick arithmetic
        nd.x += vx - pvx * 0.055 * i + wind * (0.4 + i * 0.18)
        nd.y += vy + gravity
    }
    for (let iter = 0; iter < 3; iter++) {
        nodes[0].x = ax; nodes[0].y = ay
        for (let i = 1; i < nodes.length; i++) {
            const a = nodes[i - 1]
            const b = nodes[i]
            let dx = b.x - a.x
            let dy = b.y - a.y
            const d = Math.hypot(dx, dy) || 0.0001
            const diff = (d - seg) / d
            b.x -= dx * diff
            b.y -= dy * diff
        }
    }
}

// ---- the controller -----------------------------------------------------------

export function makeAnim() {
    return {
        clip: 'idle', t: 0,
        prevClip: null, prevT: 0, blend: 1,
        forceClip: null, forceT: 0,
        facing: 1,
        pose: { ...DEFAULT_POSE },
        sash: makeChain(6, 5.5),
        beard: makeChain(3, 3.6),
        prevOnGround: true,
        seeded: false,
    }
}

function clipFor(g) {
    const p = g.p
    if (g.status === 'dying' || p.state === 'dying') return p.deathReason === 'time' ? 'dieTime' : 'dieFall'
    if (p.state === 'hang') return 'hang'
    if (p.state === 'climb') return 'climb'
    // #13211: the rim beat and the stroke keep their own word — the swim
    // rides the water's own clock (the float), not the gait's; the climb-out
    // is the climb's grammar one arm's length shorter
    if (p.state === 'climbout') return 'climbout'
    if (!p.onGround) return p.vy < -0.5 ? 'jumpRise' : 'fall'
    if (p.strikeT > 0) return 'strike'
    if (p.hurtT > 12) return 'hurt'
    if (p.state === 'swim') return 'swim'
    if (p.block) return 'block'
    // the story pose: the flask outranks the gait (the rebuild's precedence),
    // but a swing, a stagger, the ledge and the air all keep their word first
    if (p.drinkT > 0) return 'drink'
    const sp = Math.abs(p.vx)
    if (sp > 2.2) return 'run'
    if (sp > 0.3) return 'walk'
    return 'idle'
}

// ---- stage 2b: the guard's controller -----------------------------------------
// The guard shares the skeleton but not the soul. Two clips ride the SIM's own
// clocks instead of the controller's: guardWind is sampled from the wind-up
// countdown (so the blade and the hit window are the same event, frame for
// frame) and guardStun from the parry stun — the reeling is the sim's, not a
// decoration. His walk is read off his own displacement: a guard that moved
// this tick is walking, one that did not is standing at his post.
export function makeGuardAnim() {
    return {
        clip: 'guardIdle', t: 0,
        prevClip: null, prevT: 0, blend: 1,
        facing: -1,
        pose: { ...DEFAULT_POSE },
        prevX: null,
    }
}

function guardClipFor(gd, a) {
    if (gd.dead) return 'guardDie'
    if (gd.state === 'stunned') return 'guardStun'
    if (gd.state === 'wind') return 'guardWind'
    // #8189: the fury's beat stands tall in the wind-up's own raised blade —
    // the clip rides windMax - windT and the beat holds windT at 0, so the
    // pose freezes mid-raise. It must win the race against the hurtT reel
    // below: the triggering blow's stun must not bleed into the stance.
    if (gd.state === 'rage') return 'guardWind'
    if (gd.hurtT > 12) return 'guardStun' // struck: the same reel, briefly
    // #8250: the escort's whole job is the standoff — worn on the body. One
    // that reached its post holds the grounded stance; one still walking to
    // it walks, exactly as before.
    if (gd.state === 'escort') {
        return a.prevX !== null && Math.abs(gd.x - a.prevX) > 0.4 ? 'guardWalk' : 'guardStand'
    }
    if (a.prevX !== null && Math.abs(gd.x - a.prevX) > 0.4) return 'guardWalk'
    return 'guardIdle'
}

export function stepGuardAnim(a, gd) {
    const want = guardClipFor(gd, a)
    if (want !== a.clip) {
        a.prevClip = a.clip
        a.prevT = a.t
        a.clip = want
        a.t = 0
        a.blend = a.prevClip ? 0 : 1
    }
    a.blend = Math.min(1, a.blend + 1 / 7)
    a.prevX = gd.x
    a.facing = gd.facing
    a.t++

    // the wind-up rides the sim's countdown: elapsed = the guard's own fuse −
    // windT (the vizier's is 13, the post guard's 18 — stage 5 slice 1)
    let tick = a.t
    if (a.clip === 'guardWind') tick = gd.windMax - gd.windT
    else if (a.clip === 'guardStun' && gd.state === 'stunned') tick = CFG.PARRY_STUN - gd.stunT
    else if (a.clip === 'guardStun' && gd.hurtT > 0) tick = 24 - gd.hurtT

    const cur = sampleClip(a.clip, tick)
    a.pose = a.prevClip && a.blend < 1 ? blendPoses(sampleClip(a.prevClip, a.prevT), cur, EASE.smooth(a.blend)) : cur
    return a
}

// advance the animation one tick from the sim state; deterministic by law
export function stepAnim(a, g) {
    const p = g.p
    // landing crouch: a forced one-shot over whatever clip the state asks for
    const justLanded = p.onGround && !a.prevOnGround && g.status === 'play'
    a.prevOnGround = p.onGround
    if (justLanded && p.state !== 'dying') { a.forceClip = 'land'; a.forceT = 0 }
    if (a.forceClip) {
        a.forceT++
        if (a.forceT > CLIPS[a.forceClip].dur) a.forceClip = null
    }

    const want = a.forceClip || clipFor(g)
    if (want !== a.clip) {
        a.prevClip = a.clip
        a.prevT = a.t
        a.clip = want
        a.t = 0
        a.blend = a.prevClip ? 0 : 1
    }
    a.blend = Math.min(1, a.blend + 1 / 7)
    a.t++

    const cur = sampleClip(a.clip, a.t)
    a.pose = a.prevClip && a.blend < 1 ? blendPoses(sampleClip(a.prevClip, a.prevT), cur, EASE.smooth(a.blend)) : cur
    a.facing = p.facing

    // secondary motion — world-space chains anchored to the body
    const fx = p.facing
    const wind = Math.sin(g.tick * 0.045) * 0.05 + Math.sin(g.tick * 0.011 + 2) * 0.03
    if (!a.seeded) {
        // first frame: lay the chains out behind the prince so they don't snap
        for (let i = 0; i < a.sash.nodes.length; i++) {
            a.sash.nodes[i].x = p.x - fx * (4 + i * a.sash.seg)
            a.sash.nodes[i].y = p.y - 26 + i * 2
            a.sash.nodes[i].px = a.sash.nodes[i].x
            a.sash.nodes[i].py = a.sash.nodes[i].y
        }
        for (let i = 0; i < a.beard.nodes.length; i++) {
            a.beard.nodes[i].x = p.x + fx * (5 + i * a.beard.seg)
            a.beard.nodes[i].y = p.y - 40 + i * 1.5
            a.beard.nodes[i].px = a.beard.nodes[i].x
            a.beard.nodes[i].py = a.beard.nodes[i].y
        }
        a.seeded = true
    }
    stepChain(a.sash, p.x - fx * 4, p.y - 26, p.vx, wind, 0.3)
    stepChain(a.beard, p.x + fx * 5, p.y - 41, p.vx * 0.6, wind * 0.5, 0.22)
    return a
}