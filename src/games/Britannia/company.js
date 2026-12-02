// BRITANNIA — the company (#4491). In the original (Ultima IV, Origin 1985)
// the Avatar never walks the map alone: three companions trail him in single
// file, bunched at his feet when he stands and strung out along his wake when
// he walks. This module is the wake: a pure, deterministic retrace of the
// exact tiles the leader stood on, so every follower occupies only ground the
// pilgrim himself proved safe — a companion can never clip a mountain the foot
// was barred from. Boarding, landing and a moon-gate warp reset the wake: the
// party reforms around wherever the leader next stands. No dice, no state
// beyond the trail array — britanniacheck can replay every step headless.

import { MAPW } from './britmap.js'

// the original's fellowship: the Avatar plus three companions
export const PARTY = 3
// bunched at the leader's feet while the wake is short (spawn, landing, warp):
// below, left, right — the diamond the party gathers in when the map stands still
export const REST = [[0, 1], [-1, 0], [1, 0]]
// the wake holds the last N leader tiles — deep enough to string out the whole
// party many moves back, capped so a long march never grows the trail
export const WAKE_CAP = 48

// wrap-aware single-step delta: Britannia's map scrolls in world units, so the
// tile two steps west of x=2 is at x=254 — the face must still read "left"
const wdelta = (d) => ((d + MAPW / 2) % MAPW + MAPW) % MAPW - MAPW / 2

export const faceForDelta = (dx, dy) => {
    if (dx < 0) return 'left'
    if (dx > 0) return 'right'
    if (dy < 0) return 'up'
    return 'down'
}

// the leader stood here — extend the wake (one entry per distinct tile, so a
// refusal or a re-press never leaves a phantom step)
export function pushWake(wake, x, y) {
    const last = wake[wake.length - 1]
    if (!last || last.x !== x || last.y !== y) {
        wake.push({ x, y })
        if (wake.length > WAKE_CAP) wake.shift()
    }
    return wake
}

// the ship, the sand or the moon-gate moved the leader — the party forms up
// around the new standing place instead of marching back across the world
export function resetWake(wake, x, y) {
    wake.length = 0
    wake.push({ x, y })
    return wake
}

// where companion `who` (0..PARTY-1) stands: the (who+1)-th tile back along
// the wake once the trail is deep enough; bunched at the leader's feet until
// then. A mate faces along the trail toward the leader — the file reads as
// walking — and strides on the leader's cadence with a per-member phase so
// four pairs of boots never lockstep into one.
export function memberState(wake, leaderX, leaderY, moving, anim, who) {
    const slot = wake.length - 1 - (who + 1)
    if (slot < 0) {
        return {
            x: leaderX + REST[who][0],
            y: leaderY + REST[who][1],
            face: 'down',
            frame: 0,
            resting: true,
        }
    }
    const p = wake[slot]
    const next = slot + 1 < wake.length - 1 ? wake[slot + 1] : { x: leaderX, y: leaderY }
    return {
        x: p.x,
        y: p.y,
        face: faceForDelta(wdelta(next.x - p.x), wdelta(next.y - p.y)),
        frame: moving ? 1 + ((anim + who) % 2) : 0,
        resting: false,
    }
}
