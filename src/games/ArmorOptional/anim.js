// src/games/ArmorOptional/anim.js — the knight's motion law (#7572, #7548 rule 2).
//
// The hero moves at the house reference's bar: run, stop, turn, jump, land and
// hurt are distinct clips with frames between them, crossfaded on every switch,
// and something on him trails, sways and settles after the motion ends — the
// forked tabard sash, a verlet ribbon tied at the waist. The technique is the
// reference's (PrinceOfPersiaEX/anim.js: joint angles, clip tables, blend,
// chains stepped once per tick); the body is ours — proportions, clips and the
// forked tail are invented for this knight, and the sash carries the rampart
// palette (tabard blue plated / tunic red stripped), never the reference's
// crimson.
//
// Angles are radians from straight-down, positive swinging toward the facing
// (+x in local space; the renderer flips for facing < 0). hipY is pixels of
// hip lift (positive = up). Everything here is plain JSON: snapshot-safe, and
// stateHash never sees it — the sim's laws stay untouched.

export const JOINTS = ['hipY', 'lean', 'head', 'shF', 'elF', 'shB', 'elB', 'hipF', 'knF', 'hipB', 'knB']

const P = (o) => ({ hipY: 0, lean: 0, head: 0, shF: 0.12, elF: 0.25, shB: -0.12, elB: 0.25, hipF: 0.06, knF: -0.12, hipB: -0.06, knB: 0.12, ...o })

// ---- the clip table ----------------------------------------------------------
// ft = ticks per frame; loop = cycles (gait/breath) or holds (one-shot beats).

const RUN = [
    P({ hipY: 0.5, lean: 0.2, hipF: 0.75, knF: -0.25, hipB: -0.6, knB: 0.55, shF: -0.55, shB: 0.5 }),   // contact, front leg reaching
    P({ hipY: -0.5, lean: 0.24, hipF: 0.35, knF: -1.0, hipB: -0.25, knB: 0.95, shF: -0.2, shB: 0.25 }),  // the drop onto the front foot
    P({ hipY: 0.7, lean: 0.18, hipF: -0.05, knF: -0.5, hipB: 0.3, knB: 0.35, shF: 0.1, shB: -0.1 }),     // pass, body over the support
    P({ hipY: 0.2, lean: 0.2, hipF: -0.6, knF: -0.15, hipB: 0.75, knB: 0.5, shF: 0.5, shB: -0.55 }),     // contact, back leg reaching
    P({ hipY: -0.5, lean: 0.24, hipF: -0.25, knF: 0.95, hipB: 0.35, knB: -1.0, shF: 0.25, shB: -0.2 }),  // the drop onto the back foot
    P({ hipY: 0.7, lean: 0.18, hipF: 0.3, knF: 0.35, hipB: -0.05, knB: -0.5, shF: -0.1, shB: 0.1 }),     // pass again
]

const IDLE = [
    P({ hipY: 0, lean: 0.03, head: 0.02, shF: 0.1, shB: -0.1, elF: 0.3, elB: 0.3 }),
    P({ hipY: -0.4, lean: 0.02, head: 0, shF: 0.14, shB: -0.14, elF: 0.34, elB: 0.34 }),
    P({ hipY: -0.7, lean: 0.01, head: -0.02, shF: 0.16, shB: -0.16, elF: 0.36, elB: 0.36 }),
    P({ hipY: -0.3, lean: 0.02, head: 0, shF: 0.13, shB: -0.13, elF: 0.33, elB: 0.33 }),
]

const JUMP = [
    P({ hipY: 0.8, lean: 0.1, hipF: 0.5, knF: -1.3, hipB: -0.4, knB: 1.1, shF: -0.7, shB: 0.6, elF: 0.5, elB: 0.5 }),  // the launch, legs folding
    P({ hipY: 0.4, lean: 0.14, hipF: 0.8, knF: -1.6, hipB: -0.2, knB: 1.3, shF: -0.4, shB: 0.4, elF: 0.7, elB: 0.7 }), // rise, knees to the chest
    P({ hipY: 0.1, lean: 0.16, hipF: 0.5, knF: -1.1, hipB: -0.5, knB: 0.9, shF: -0.2, shB: 0.3, elF: 0.6, elB: 0.6 }), // peak, gathering
]

const FALL = [
    P({ hipY: 0, lean: -0.08, hipF: 0.35, knF: -0.5, hipB: -0.3, knB: 0.4, shF: 0.6, shB: -0.6, elF: 0.4, elB: 0.4 }), // reach for the ground
    P({ hipY: -0.3, lean: -0.12, hipF: 0.55, knF: -0.3, hipB: -0.5, knB: 0.3, shF: 0.9, shB: -0.9, elF: 0.3, elB: 0.3 }), // the brace, arms up
    P({ hipY: -0.5, lean: -0.1, hipF: 0.7, knF: -0.2, hipB: -0.65, knB: 0.2, shF: 1.1, shB: -1.1, elF: 0.25, elB: 0.25 }), // spread, waiting
]

const LAND = [
    P({ hipY: -2.2, lean: 0.34, head: 0.1, hipF: 0.95, knF: -1.7, hipB: -0.75, knB: 1.5, shF: -0.8, shB: 0.7, elF: 0.6, elB: 0.6 }),  // the impact compress
    P({ hipY: -1.4, lean: 0.26, head: 0.06, hipF: 0.7, knF: -1.3, hipB: -0.55, knB: 1.2, shF: -0.5, shB: 0.5, elF: 0.5, elB: 0.5 }),
    P({ hipY: -0.4, lean: 0.14, head: 0.02, hipF: 0.3, knF: -0.6, hipB: -0.3, knB: 0.6, shF: -0.2, shB: 0.2, elF: 0.4, elB: 0.4 }),   // the rise again
]

const TURN = [
    P({ hipY: -0.6, lean: -0.22, head: -0.15, hipF: 0.4, knF: -0.8, hipB: -0.4, knB: 0.8, shF: 0.7, shB: -0.7, elF: 0.5, elB: 0.5 }), // the pivot, weight on the back foot
    P({ hipY: -0.9, lean: -0.1, head: -0.05, hipF: 0.15, knF: -0.9, hipB: -0.15, knB: 0.9, shF: 0.9, shB: -0.9, elF: 0.6, elB: 0.6 }), // the twist through
    P({ hipY: -0.2, lean: 0.06, head: 0.02, hipF: 0.1, knF: -0.3, hipB: -0.1, knB: 0.3, shF: 0.3, shB: -0.3, elF: 0.4, elB: 0.4 }),   // facing again
]

const HURT = [
    P({ hipY: -0.8, lean: -0.4, head: -0.3, hipF: 0.5, knF: -0.6, hipB: -0.5, knB: 0.7, shF: -0.9, shB: -0.7, elF: 0.8, elB: 0.8 }),  // the strike-back
    P({ hipY: -0.5, lean: -0.28, head: -0.18, hipF: 0.35, knF: -0.5, hipB: -0.4, knB: 0.6, shF: -0.6, shB: -0.5, elF: 0.7, elB: 0.7 }),
    P({ hipY: -0.1, lean: -0.08, head: -0.04, hipF: 0.15, knF: -0.25, hipB: -0.2, knB: 0.3, shF: -0.2, shB: -0.2, elF: 0.4, elB: 0.4 }), // gathering himself
]

const THROW = [
    P({ hipY: -0.4, lean: -0.2, head: -0.1, hipF: 0.3, knF: -0.5, hipB: -0.4, knB: 0.6, shB: -1.3, elB: 1.5, shF: 0.3, elF: 0.6 }),   // windup, the torch arm cocked back
    P({ hipY: -0.2, lean: -0.05, head: 0, hipF: 0.2, knF: -0.4, hipB: -0.3, knB: 0.5, shB: -1.9, elB: 1.2, shF: 0.5, elF: 0.5 }),     // the raise
    P({ hipY: 0.3, lean: 0.3, head: 0.1, hipF: 0.6, knF: -0.4, hipB: -0.6, knB: 0.7, shF: 1.5, elF: 0.1, shB: 0.4, elB: 0.5 }),       // the release, arm extended
    P({ hipY: 0.1, lean: 0.2, head: 0.05, hipF: 0.4, knF: -0.3, hipB: -0.4, knB: 0.5, shF: 0.9, elF: 0.3, shB: 0.2, elB: 0.4 }),      // the follow-through
]

const DEAD = [
    P({ hipY: -1.2, lean: -0.1, head: -0.25, hipF: 0.4, knF: -0.4, hipB: -0.3, knB: 0.5, shF: -0.4, shB: -0.4, elF: 0.2, elB: 0.2 }), // the limp
    P({ hipY: -1.6, lean: -0.05, head: -0.3, hipF: 0.5, knF: -0.3, hipB: -0.4, knB: 0.4, shF: -0.5, shB: -0.5, elF: 0.15, elB: 0.15 }),
]

export const CLIPS = {
    run: { ft: 5, loop: true, frames: RUN },
    idle: { ft: 14, loop: true, frames: IDLE },
    jump: { ft: 4, loop: false, frames: JUMP },
    fall: { ft: 4, loop: false, frames: FALL },
    land: { ft: 3, loop: false, frames: LAND },
    turn: { ft: 3, loop: false, frames: TURN },
    hurt: { ft: 4, loop: false, frames: HURT },
    throw: { ft: 3, loop: false, frames: THROW },
    dead: { ft: 6, loop: false, frames: DEAD },
}

const BLEND = 4 // ticks of crossfade on every clip switch

function frameOf(clip, t) {
    const c = CLIPS[clip]
    const i = Math.floor(t / c.ft)
    return c.loop ? i % c.frames.length : Math.min(c.frames.length - 1, i)
}

function blendPoses(a, b, u) {
    const o = {}
    for (const j of JOINTS) o[j] = a[j] + (b[j] - a[j]) * u
    return o
}

// ---- secondary motion: the sash, a verlet ribbon -----------------------------

function makeChain(n, seg) {
    const nodes = []
    for (let i = 0; i < n; i++) nodes.push({ x: 0, y: 0, px: 0, py: 0 })
    return { nodes, seg }
}

// One tick of the ribbon: the anchor is pinned to the waist, each node keeps
// its velocity with a little damping, the anchor's motion drags the chain
// (inertia), the wind is tick arithmetic, and three relaxation passes hold the
// segment lengths. Settle law: with the anchor still and the wind at rest the
// nodes hang — the sash comes to rest after the last motion (#7548 rule 2).
function stepChain(chain, ax, ay, pvx, pvy, wind, gravity) {
    const { nodes, seg } = chain
    nodes[0].x = ax
    nodes[0].y = ay
    nodes[0].px = ax
    nodes[0].py = ay
    for (let i = 1; i < nodes.length; i++) {
        const nd = nodes[i]
        const vx = (nd.x - nd.px) * 0.86
        const vy = (nd.y - nd.py) * 0.86
        nd.px = nd.x
        nd.py = nd.y
        nd.x += vx - pvx * 0.05 * i + wind * (0.35 + i * 0.14)
        nd.y += vy - pvy * 0.05 * i + gravity
    }
    for (let iter = 0; iter < 3; iter++) {
        nodes[0].x = ax
        nodes[0].y = ay
        for (let i = 1; i < nodes.length; i++) {
            const p = nodes[i - 1]
            const q = nodes[i]
            const dx = q.x - p.x
            const dy = q.y - p.y
            const d = Math.hypot(dx, dy) || 0.0001
            const diff = (d - seg) / d
            q.x -= dx * diff
            q.y -= dy * diff
        }
    }
}

// The waist anchor in world space — the renderer ties the sash here too.
export function waistOf(k, pose) {
    return { x: k.x + pose.lean * 2 - k.facing * 1.0, y: k.y - 9 - pose.hipY }
}

export function makeKnightAnim() {
    return {
        clip: 'run', t: 0,
        prevClip: null, prevFrame: 0, mix: 1,
        pose: P({}),
        sash: makeChain(5, 2.0),
    }
}

// Re-seed the ribbon at the current waist (respawn, act change): a chain
// dragged across the map would snap for a few ticks otherwise.
export function resetKnightAnim(k) {
    const a = k.anim
    const w = waistOf(k, a.pose)
    for (let i = 0; i < a.sash.nodes.length; i++) {
        const nd = a.sash.nodes[i]
        nd.x = w.x - k.facing * i * a.sash.seg
        nd.y = w.y + i * 1.2
        nd.px = nd.x
        nd.py = nd.y
    }
}

// Once per tick, from the sim: advance the clip, crossfade, settle the ribbon.
export function stepKnightAnim(k, tick) {
    const a = k.anim
    const want = k.dead ? 'dead' : k.pose
    if (want !== a.clip) {
        a.prevClip = a.clip
        a.prevFrame = frameOf(a.clip, a.t)
        a.mix = 0
        a.clip = want
        a.t = 0
    } else {
        a.t++
    }
    if (a.mix < 1) a.mix = Math.min(1, a.mix + 1 / BLEND)
    const cur = CLIPS[a.clip].frames[frameOf(a.clip, a.t)]
    a.pose = a.mix >= 1 || !a.prevClip ? cur : blendPoses(CLIPS[a.prevClip].frames[a.prevFrame], cur, a.mix)
    const w = waistOf(k, a.pose)
    // Gusts in world space plus a standing bias behind the facing: at rest the
    // ribbon would hang straight down and hide under the torso (it is drawn
    // under the body), so while the anchor is nearly still a light "breeze
    // from the front" leans it out behind the legs where the eye can follow
    // it. The bias fades out as soon as the knight walks (|vx| >= ~0.8), where
    // the anchor-inertia term inside stepChain owns the ribbon outright.
    const rest = Math.max(0, 1 - Math.abs(k.vx) * 1.2)
    const wind = 0.007 + 0.013 * Math.sin(tick / 41) + 0.007 * Math.sin(tick / 17) - k.facing * 0.05 * rest
    stepChain(a.sash, w.x, w.y, k.vx, k.vy, wind, 0.1)
}