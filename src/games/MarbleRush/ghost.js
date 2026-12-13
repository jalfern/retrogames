// MARBLE RUSH — ghost.js: the best-run ghost (#7136). Pure, no THREE, no
// localStorage — the cabinet hands it a store-shaped object ({getItem,setItem}),
// so the Node checks drive it with a stub. A ghost is the recording of the run
// that set the shelf best: one pose sample per sim tick (s, u, y in
// centimetres, flat), replayed beside the player as a translucent marble that
// collides with nothing — a memory, not an obstacle. The sim never sees it:
// stateHash, autoPad and every pinned bot line are untouched by design.
//
// The time axis: a run's tick 1 is the first step() of the game (the countdown
// pre-roll); PHASE_TICKS (60 = GO_DELAY 1.0 s at 60 Hz) steps pass before the
// clock starts, so sample j (0-based) is tick j+1 at clock tickTime(j+1).
// Player and ghost share that axis — both runs count the same sim ticks — so
// poseAt(rec, gs.tick) is "where your best run was at this moment".

export const GHOST_KEY = 'marble-rush-ghost-v1'
export const PHASE_TICKS = 60          // countdown ticks before the clock starts
export const REC_CAP = 60 * 180        // sample ceiling (3 min): a stalled run cannot grow the store forever

const Q = 100                          // centimetre quantisation — ghost-grade precision

// clock seconds at a tick (0 through the countdown, then the stage clock)
export const tickTime = (tick) => Math.max(0, tick - PHASE_TICKS) / 60

// append the marble's pose to a live recording (flat [s,u,y] cm triples).
// Capped: the shell calls this every play tick; a pathologically long run
// stops growing instead of ballooning the store.
export const pushPose = (rec, gs) => {
    if (rec.length >= REC_CAP * 3) return rec
    rec.push(Math.round(gs.s * Q), Math.round(gs.u * Q), Math.round(gs.y * Q))
    return rec
}

// the ghost's pose at a tick: sample j ↔ tick j+1, clamped at both ends
// (before the first sample and after the finish both park on the nearest one)
export function poseAt(rec, tick) {
    const n = rec.length / 3
    if (!n) return null
    let i = tick - 1
    if (i < 0) i = 0
    if (i > n - 1) i = n - 1
    return { s: rec[i * 3] / Q, u: rec[i * 3 + 1] / Q, y: rec[i * 3 + 2] / Q }
}

// the first-pass staircase: [station, clock] each time the ghost reaches a NEW
// furthest station while on the shelf (y at or above the rim). Falls (below
// the rim) and post-respawn re-approaches are skipped — the ghost passed that
// station before it fell, and the staircase stays monotone in s for the delta
// search. This is the ghost's pace sheet.
export function crossingTimes(rec) {
    const out = []
    let maxS = -Infinity
    for (let i = 0; i * 3 < rec.length; i++) {   // sample i lives at tick i+1 — the FLAT index is 3i, not the tick (#7149: passing j through was a ~3× clock inflation)
        const j = i * 3
        const s = rec[j] / Q
        const y = rec[j + 2] / Q
        if (y < -0.5) continue          // below the rim: falling, not riding
        if (s > maxS) { maxS = s; out.push([s, tickTime(i + 1)]) }
    }
    return out
}

// your clock minus the ghost's clock at YOUR station, bracketed and lerped on
// the staircase. Negative (green): you are AHEAD of your best run; positive
// (amber): behind. null when there is no ghost.
export function deltaAt(crossings, playerT, playerS) {
    if (!crossings || !crossings.length) return null
    if (playerS <= crossings[0][0]) return playerT - crossings[0][1]
    for (let i = 1; i < crossings.length; i++) {
        if (playerS <= crossings[i][0]) {
            const [s0, t0] = crossings[i - 1]
            const [s1, t1] = crossings[i]
            const f = s1 > s0 ? (playerS - s0) / (s1 - s0) : 0
            return playerT - (t0 + (t1 - t0) * f)
        }
    }
    return playerT - crossings[crossings.length - 1][1]
}

// the ghost's station at a clock moment — deltaAt's inverse. The staircase is
// monotone in BOTH axes (first-pass crossings only), so bracket + lerp; before
// the first crossing and after the last the ghost parks on the nearest
// station. null without a ghost. This is the pace mark on the progress bar:
// where your best run WAS when your clock read playerT.
export function stationAt(crossings, playerT) {
    if (!crossings || !crossings.length) return null
    if (playerT <= crossings[0][1]) return crossings[0][0]
    for (let i = 1; i < crossings.length; i++) {
        if (playerT <= crossings[i][1]) {
            const [s0, t0] = crossings[i - 1]
            const [s1, t1] = crossings[i]
            const f = t1 > t0 ? (playerT - t0) / (t1 - t0) : 0
            return s0 + (s1 - s0) * f
        }
    }
    return crossings[crossings.length - 1][0]
}

// the delta's side: -1 AHEAD (green), +1 BEHIND (amber).
export const deltaSign = (d) => (d <= 0 ? -1 : 1)

// the overtake pop's trigger (#7149). A real ghost paces within hair of the
// run that set it, so the delta hovers around zero and a raw sign flip would
// spam the pop — the flip must be DECISIVE (|d| >= POP_MIN) to fire, and the
// first reading of a run commits the side silently. Returns the side to
// remember and whether to pop; pure, so the Node gate can bite it.
export const POP_MIN = 0.12
export function overtakeFlip(prev, d) {
    const sign = deltaSign(d)
    if (prev === 0) return { sign, pop: false }
    if (sign !== prev && Math.abs(d) >= POP_MIN) return { sign, pop: true }
    return { sign: prev, pop: false }
}

// the store: a JSON array indexed by stage, each entry { t, d } — the best
// time the ghost ran and its flat centimetre recording. Corrupt or private-
// mode storage degrades to no ghosts, never to a crash.
export function loadGhosts(store) {
    try {
        const raw = JSON.parse(store.getItem(GHOST_KEY) || '[]')
        return Array.isArray(raw) ? raw : []
    } catch { return [] }
}

export function saveGhost(store, idx, t, rec) {
    try {
        const all = loadGhosts(store)
        while (all.length <= idx) all.push(null)
        all[idx] = { t: Math.round(t * 100) / 100, d: rec.slice() }
        store.setItem(GHOST_KEY, JSON.stringify(all))
    } catch { /* private mode: the ghost is a luxury */ }
}

// the visibility switch (#7149): does the cabinet render the best-run memory
// at all? Defaults ON — the ghost is the game's signature; only an explicit
// off hides it. Corrupt or private-mode storage degrades to ON, the same
// luxury-not-a-crash rule as the ghost itself. Pure over the store shape, so
// the Node gate can bite it.
export const GHOSTON_KEY = 'marble-rush-ghoston-v1'

export function loadGhostOn(store) {
    try {
        const raw = store.getItem(GHOSTON_KEY)
        if (raw == null) return true
        return !(raw === '0' || raw === 'false')
    } catch { return true }
}

export function saveGhostOn(store, on) {
    try { store.setItem(GHOSTON_KEY, on ? '1' : '0') } catch { /* private mode */ }
}
