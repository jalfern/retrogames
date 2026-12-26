// Q*BERT autopilot: BFS over the cube graph to the nearest cube that still
// needs a flip, frozen while a hazard occupies or is about to occupy the next
// step. The attract demo replays this run; qbertcheck proves it clears round 1
// with one fewer life than the player gets (the slack rule).

import { id, rowOf, colOf, neighbors, valid, neededCubes, edgeDist, ROWS, BONUS_ROWS, BONUS_COLS } from './sim.js'

function bfsPath(from, targets, blocked) {
    if (targets.has(from)) return []
    const prev = new Map([[from, -1]])
    let frontier = [from]
    while (frontier.length) {
        const next = []
        for (const n of frontier) {
            for (const m of neighbors(n)) {
                if (prev.has(m) || blocked.has(m)) continue
                prev.set(m, n)
                if (targets.has(m)) {
                    const path = []
                    let cur = m
                    while (cur !== from) { path.unshift(cur); cur = prev.get(cur) }
                    return path
                }
                next.push(m)
            }
        }
        frontier = next
    }
    return null
}

function dirBetween(a, b) {
    const dr = rowOf(b) - rowOf(a), dc = colOf(b) - colOf(a)
    if (dr === -1 && dc === -1) return 'ul'
    if (dr === -1) return 'ur'
    if (dc === 0) return 'dl'
    return 'dr'
}

// The bonus field (#6941): the same BFS, over the flat 4x7 grid's true
// diagonals, to the nearest creature still on the field. Nothing blocks a
// cell here — the field has no hazards — so the pilot simply walks the
// shortest hop path and collects everything.
const BONUS_DIRS = { ul: [-1, -1], ur: [-1, 1], dl: [1, -1], dr: [1, 1] }

function planBonus(gs) {
    const p = gs.player
    if (gs.pending || p.hop || !gs.bonus) return {}
    const targets = new Set(gs.bonus.creatures.filter((c) => !c.got).map((c) => id(c.r, c.c)))
    if (!targets.size) return {}
    const me = id(p.r, p.c)
    if (targets.has(me)) return {}
    const prev = new Map([[me, null]])
    let frontier = [me], hit = -1
    outer: while (frontier.length) {
        const next = []
        for (const n of frontier) {
            for (const [d, [dr, dc]] of Object.entries(BONUS_DIRS)) {
                const rr = rowOf(n) + dr, cc = colOf(n) + dc
                if (rr < 0 || rr >= BONUS_ROWS || cc < 0 || cc >= BONUS_COLS) continue
                const m = id(rr, cc)
                if (prev.has(m)) continue
                prev.set(m, [n, d])
                if (targets.has(m)) { hit = m; break outer }
                next.push(m)
            }
        }
        frontier = next
    }
    if (hit < 0) return {}
    let cur = hit
    while (prev.get(cur)[0] !== me) cur = prev.get(cur)[0]
    return { [prev.get(cur)[1]]: true }
}

export function plan(gs) {
    if (gs.phase === 'bonus') return planBonus(gs)
    const p = gs.player
    if (gs.end || gs.pending || p.dying || p.hop || p.ride) return {}
    const me = id(p.r, p.c)
    const needed = neededCubes(gs)
    if (!needed.length) return {}

    const blocked = new Set()
    let inBand = false   // a hazard is about to land on the cube we stand on
    for (const s of gs.snakes) {
        const sc = id(s.r, s.c)
        blocked.add(sc)
        if (s.ball) {
            // The ball's next bounce lands on one of its two down-cubes: block
            // the whole landing band so the route stays clear of it. A hop takes
            // 12 ticks but a bounce only 20, so a cube one band lower can still
            // be reached by the ball before the pilot clears it — block the
            // projected band one bounce further too. If the pilot is ALREADY
            // inside the live band with one bounce to go, the route no longer
            // matters — hop out of it (see the flee below).
            for (const m of neighbors(sc)) {
                if (rowOf(m) === s.r + 1) blocked.add(m)
                for (const n of neighbors(m)) if (rowOf(n) === s.r + 2) blocked.add(n)
            }
            if (s.enter <= 0 && s.dropT <= 20) {
                for (const m of neighbors(sc)) if (rowOf(m) === s.r + 1 && m === me) inBand = true
            }
            continue
        }
        if (s.enter <= 0 && s.dropT <= 24) for (const m of neighbors(me)) if (m === sc) blocked.add(m)
        if (s.enter > 0) blocked.add(id(0, 0))
        if (edgeDist(sc, me) === 1 && s.dropT <= 18) return {}
    }
    for (const b of gs.balls) {
        blocked.add(id(b.r, b.c))
        // the ricochet's path is deterministic from the side — block the next
        // three cubes of it, not just the immediate next: a hop takes 12 ticks
        // but a bounce only 20, so a cube two bounces down can still be reached
        // by the ball before the pilot clears it
        let rr = b.r, cc = b.c
        for (let k = 0; k < 3; k++) {
            const nr = rr + 1
            const nc = b.side < 0 ? cc : cc + 1
            if (!valid(nr, nc) || (b.side > 0 && nc >= ROWS[nr])) break
            blocked.add(id(nr, nc))
            rr = nr; cc = nc
        }
        // flee if the ball is one step from landing on us
        const nr = b.r + 1, nc = b.side < 0 ? b.c : b.c + 1
        if (valid(nr, nc) && b.stepT <= 20 && id(nr, nc) === me) inBand = true
    }
    for (const sl of gs.slicks) {
        blocked.add(id(sl.r, sl.c))
        if (sl.c > 0) blocked.add(id(sl.r, sl.c - 1))
    }
    if (inBand) {
        // survival beats routing: hop to the adjacent cube furthest from every
        // hazard. One hop (12 ticks) always beats one bounce/ricochet (20).
        let best = null, bestD = -1
        for (const m of neighbors(me)) {
            if (blocked.has(m)) continue
            let d = 1e9
            for (const s of gs.snakes) d = Math.min(d, edgeDist(m, id(s.r, s.c)))
            for (const b of gs.balls) d = Math.min(d, edgeDist(m, id(b.r, b.c)))
            if (d > bestD) { bestD = d; best = m }
        }
        if (best !== null) return { [dirBetween(me, best)]: true }
        return {}
    }
    const targets = new Set(needed)
    targets.delete(me)
    const path = bfsPath(me, targets, blocked)
    if (!path || !path.length) return {}
    const next = path[0]
    if (blocked.has(next)) return {}
    // a runner currently crossing any row our route uses: wait it out
    for (const u of gs.runners) {
        const spans = path.some((i) => rowOf(i) === u.row) || p.r === u.row
        if (spans) return {}
    }
    return { [dirBetween(me, next)]: true }
}
