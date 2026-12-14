// THE SMILEY WALL — the autopilot. The same brain the attract demo flies and
// smileywallcheck graduates on: walk the BFS gradient to the gate, put down
// anything that lines up on your column or row, dodge bolts that come down
// your lane, and when Evil Otto comes, run the maze-step distance away from
// him — preferring open cells and steps that still make progress toward the
// gate. No cheating — it reads the same state a player does, so a planner
// clear IS the winnability proof.

import { CELL, COLS, ROWS, OX, OY, cellOf, isFloor, roomOf, EXIT_CELL, robotPos } from './sim.js'

function bfsFrom(s, sources) {
    const dist = new Int16Array(COLS * ROWS).fill(-1)
    const q = []
    for (const [c, r] of sources) {
        const idx = r * COLS + c
        if (dist[idx] === -1) { dist[idx] = 0; q.push(idx) }
    }
    for (let head = 0; head < q.length; head++) {
        const idx = q[head]
        const c = idx % COLS, r = (idx / COLS) | 0
        const d = dist[idx]
        const nb = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]
        for (const [nc, nr] of nb) {
            if (!isFloor(s, nc, nr)) continue
            const ni = nr * COLS + nc
            if (dist[ni] !== -1) continue
            dist[ni] = d + 1
            q.push(ni)
        }
    }
    return dist
}

function neighbors(s, c, r) {
    const out = []
    if (isFloor(s, c + 1, r)) out.push([c + 1, r])
    if (isFloor(s, c - 1, r)) out.push([c - 1, r])
    if (isFloor(s, c, r + 1)) out.push([c, r + 1])
    if (isFloor(s, c, r - 1)) out.push([c, r - 1])
    return out
}

function dirPad(s, toCell) {
    const cx = OX + toCell[0] * CELL + CELL / 2
    const cy = OY + toCell[1] * CELL + CELL / 2
    const dx = cx - s.player.x, dy = cy - s.player.y
    const vertical = Math.abs(dy) >= Math.abs(dx)
    // at a doorway: square up on the lane first, then commit — rooms are
    // open, the door's side walls are not, and a clipped corner holds fast
    const [cc, cr] = cellOf(s.player.x, s.player.y)
    const inRoom = roomOf(cc, cr) >= 0
    if (vertical && Math.abs(dx) > 3 && inRoom) return dx > 0 ? { right: true } : { left: true }
    if (!vertical && Math.abs(dy) > 3 && inRoom) return dy > 0 ? { down: true } : { up: true }
    if (vertical) return dy > 0 ? { down: true } : { up: true }
    return dx > 0 ? { right: true } : { left: true }
}

// run from the threats: maximize maze-step distance from them, prefer open
// cells, and break ties toward the gate so fleeing still makes progress
function fleeCell(s, threats, exitDist) {
    const field = bfsFrom(s, threats)
    const [pc, pr] = cellOf(s.player.x, s.player.y)
    let best = null, bestScore = -Infinity
    for (const [c, r] of neighbors(s, pc, pr)) {
        const d = field[r * COLS + c]
        if (d === -1) continue
        const open = neighbors(s, c, r).length
        const prog = exitDist[pr * COLS + pc] - exitDist[r * COLS + c]
        const score = d * 10 + open * 4 + prog * 2
        if (score > bestScore) { bestScore = score; best = [c, r] }
    }
    return best
}

export function plan(s) {
    if (s.phase !== 'play') return {}
    const p = s.player
    const [pc, pr] = cellOf(p.x, p.y)
    const exitDist = bfsFrom(s, [EXIT_CELL])

    // truly stuck (a corner the geometry will not give): back out one step
    if (p.stuck > 6 && (p.lastReq[0] || p.lastReq[1])) {
        const [rx, ry] = [-p.lastReq[0], -p.lastReq[1]]
        if (rx > 0) return { right: true }
        if (rx < 0) return { left: true }
        if (ry > 0) return { down: true }
        return { up: true }
    }

    // ---- a bolt coming down your lane: step out of it ----------------------
    for (const b of s.ebullets) {
        const dx = p.x - b.x, dy = p.y - b.y
        const dist = Math.hypot(dx, dy)
        if (dist > 140) continue
        if (Math.abs(b.vy) < 0.1 && Math.abs(dy) < 10 && Math.sign(dx) === Math.sign(b.vx)) {
            // same row, inbound: step up or down
            const opts = neighbors(s, pc, pr).filter(([c, r]) => c === pc && r !== pr)
            if (opts.length) return dirPad(s, opts[dy > 0 ? 0 : opts.length - 1])
        }
        if (Math.abs(b.vx) < 0.1 && Math.abs(dx) < 10 && Math.sign(dy) === Math.sign(b.vy)) {
            // same column, inbound: step left or right
            const opts = neighbors(s, pc, pr).filter(([c, r]) => r === pr && c !== pc)
            if (opts.length) return dirPad(s, opts[dx > 0 ? 0 : opts.length - 1])
        }
    }

    // ---- Evil Otto or a close crowd: run the maze-step distance ------------
    // walkers are slow — only the contact range scares them; chasers and
    // shooters get a wider berth
    const ottoClose = s.otto && Math.hypot(s.otto.x - p.x, s.otto.y - p.y) < 170
    const closeRobots = s.robots.filter((rb) => {
        const rp = robotPos(rb)
        const d = Math.hypot(rp.x - p.x, rp.y - p.y)
        return rb.type === 'walker' ? d < 2 * CELL : d < 4.5 * CELL
    })
    if (ottoClose || closeRobots.length) {
        const threats = []
        if (ottoClose) {
            const [oc, or_] = cellOf(s.otto.x, s.otto.y)
            threats.push([oc, or_])
        }
        for (const rb of closeRobots) threats.push(rb.cell)
        const cell = fleeCell(s, threats, exitDist)
        if (cell) {
            // if a close threat is aligned and your bolt is free, kill it
            // instead of dancing — but only from a safe distance
            for (const rb of closeRobots) {
                const rp = robotPos(rb)
                const d = Math.hypot(rp.x - p.x, rp.y - p.y)
                if (d > 26 && !s.bullet) {
                    const [rc, rr] = rb.cell
                    if (rc === pc || rr === pr) return { ...dirPad(s, cell), a: true }
                }
            }
            return dirPad(s, cell)
        }
    }

    // ---- walk the gradient to the gate; shoot anything aligned ------------
    if (pc === EXIT_CELL[0] && pr === EXIT_CELL[1]) return {}
    let next = null, best = exitDist[pr * COLS + pc]
    for (const [c, r] of neighbors(s, pc, pr)) {
        const d = exitDist[r * COLS + c]
        if (d !== -1 && d < best) { best = d; next = [c, r] }
    }
    if (!next) return {}

    // a robot squatting on the next cell: face it, fire, and close the
    // distance a step — the bolt outruns it by a factor of six
    for (const rb of s.robots) {
        if ((rb.cell[0] === next[0] && rb.cell[1] === next[1]) ||
            (rb.target[0] === next[0] && rb.target[1] === next[1])) {
            return s.bullet ? {} : { ...dirPad(s, next), a: true }
        }
    }

    // aligned robot in range and a free bolt? take the shot on the move
    if (!s.bullet) {
        let target = null, td = Infinity
        for (const rb of s.robots) {
            const rp = robotPos(rb)
            const [bc, br] = cellOf(rp.x, rp.y)
            const d = Math.hypot(rp.x - p.x, rp.y - p.y)
            if ((bc === pc || br === pr) && d < 8 * CELL && d < td) { td = d; target = rb }
        }
        if (target) return { ...dirPad(s, next), a: true }
    }
    return dirPad(s, next)
}