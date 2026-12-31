// The training course's witness line (#12724, slice 2) — one deterministic
// plan, two consumers: papercheck replays it through step() and pins the
// ending, and the attract demo can ride it. The plan is data (throw events +
// barrier lanes), the policy is a closure over the event index, so the line
// cannot drift from the pins: there is exactly one source of truth.
//
// Physics the plan is built on (all exact in fp at MID pedal = 2.0):
//   - side throws spawn at (x, s) and sweep at +-6/tick; a target is struck
//     when |paperX - t.x| <= w/2 and |s - t.s| <= 6, so the throw must be
//     released within 6 of the target's s, from a lean that puts the first
//     sweep step inside the target's x-band.
//   - fwd throws spawn at s+10 and run +8/tick (first hit-test at s+18), so
//     any release whose lattice s+18+8k lands within 6 of the target strikes;
//     the plan releases each centre target 18 early for a k=0 hit — except
//     3170, whose release at 3134 rides the lattice 3152/3160/3168 and hits
//     at k=2, BEFORE the 3160 side target's window opens. Release order is
//     therefore not target order.
//   - full-width walls sit 16 past their ramp; a launch anywhere in the band
//     is already at y >= 12.5 two ticks later, before the wall band opens.

// Throw events in RELEASE order. t = target index in COURSE.targets;
// stand = the x the boy must hold; throwS = the first s at which the release
// is legal (the bands are wider: +/-6 for side, a lattice window for fwd).
export const COURSE_PLAN = [
    { t: 0, kind: 'side', side: -1, throwS: 296, stand: -20 },   // x=-30: paper -26
    { t: 1, kind: 'side', side: 1, throwS: 698, stand: 18 },     // x=28: paper 24
    { t: 2, kind: 'side', side: -1, throwS: 948, stand: -14 },   // x=-24: paper -20
    { t: 3, kind: 'fwd', throwS: 1232, stand: 0 },               // x=0: f.s=1250 k=0
    { t: 4, kind: 'side', side: 1, throwS: 1648, stand: 20 },    // x=30: paper 26
    { t: 5, kind: 'side', side: -1, throwS: 1948, stand: -20 },  // x=-30: paper -26
    { t: 6, kind: 'side', side: 1, throwS: 2148, stand: 14 },    // x=24: paper 20
    { t: 7, kind: 'side', side: -1, throwS: 2448, stand: -10 },  // x=-20: paper -16
    { t: 8, kind: 'side', side: 1, throwS: 2548, stand: 24 },    // x=34: paper 30
    { t: 9, kind: 'fwd', throwS: 2732, stand: 0 },               // x=0: f.s=2750 k=0
    { t: 10, kind: 'side', side: -1, throwS: 2996, stand: -18 }, // x=-28: paper -24
    { t: 11, kind: 'side', side: 1, throwS: 3078, stand: 18 },   // x=28: paper 24
    { t: 12, kind: 'side', side: -1, throwS: 3128, stand: -10 }, // x=-20: paper -16
    { t: 14, kind: 'fwd', throwS: 3134, stand: 0 },              // x=0: lattice 3168 k=2
    { t: 13, kind: 'side', side: 1, throwS: 3156, stand: 10 },   // x=20: paper ~16
]

// Barrier lanes: while s is inside [from, to], the desired x is clamped to
// [lo, hi]. The two wall ramps get a launch lane (x = 0, inside the ramp band).
export const COURSE_LANES = [
    { from: 470, to: 510, lo: 0, hi: 0 },        // ramp 1 -> wall at 516
    { from: 1120, to: 1165, lo: -64, hi: -14 },  // barrier 1150: open left
    { from: 1660, to: 1770, lo: 10, hi: 64 },    // barrier 1750: open right
    { from: 1990, to: 2070, lo: -64, hi: 0 },    // barrier 2050: open left
    { from: 2600, to: 2670, lo: -40, hi: -40 },  // barrier 2650: hard left
    { from: 2860, to: 2910, lo: 0, hi: 0 },      // ramp 4 -> wall at 2916
]

const DEADBAND = 1.2   // bang-bang: steer only when more than this off-line
const READY = 3.5      // how far off the stand x a side throw may fire
const FWD_BAND = 10    // centre targets are w=20: |paperX| <= 10

/**
 * The witness policy: a closure that turns a course game state into one
 * tick's input. Stateful by design — it remembers the event index and that
 * it has thrown (so the release fires once, not every tick of the window).
 * Pure with respect to `g`: it never mutates the game.
 */
export function makeCoursePolicy() {
    let ev = 0
    let thrown = false
    return (g) => {
        if (thrown) { ev++; thrown = false }
        const e = COURSE_PLAN[ev]
        let desired = e ? e.stand : 0
        for (const z of COURSE_LANES) {
            if (g.s >= z.from && g.s <= z.to) {
                desired = Math.min(Math.max(desired, z.lo), z.hi)
            }
        }
        const dx = desired - g.x
        const steer = dx > DEADBAND ? 1 : dx < -DEADBAND ? -1 : 0
        let thr = 0
        if (e && g.s >= e.throwS) {
            if (e.kind === 'side') {
                const leanOk = e.side < 0 ? g.x <= -6 : g.x >= 6
                if (Math.abs(g.x - e.stand) <= READY && leanOk) { thr = e.side; thrown = true }
            } else if (Math.abs(g.x) <= FWD_BAND) {
                thr = 2
                thrown = true
            }
        }
        return { pedal: 1, steer, throw: thr }
    }
}