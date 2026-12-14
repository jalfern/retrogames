// THE SMILEY WALL — the pure simulation. A Berzerk (Stern, 1980)-style vector
// maze in the one-screen idiom: rooms and corridors, walls that shoot open,
// robots that stream in, ONE shot at a time, and the Grin — the unkillable
// smiley sphere that comes for you if you linger in one room too long.
//
// No DOM, no React, no assets: deterministic 60Hz ticks, every random derived
// from s.rngState (a plain integer — mulberry32 stepped by hand), so the whole
// state is JSON-copyable (snapshot/restore safe) and hash-for-hash
// reproducible. The shell only paints and listens; the check script audits
// the laws offline against this exact code.

export const W = 640
export const H = 480
export const CELL = 23
export const COLS = 24
export const ROWS = 16
export const OX = 44
export const OY = 60
export const FIXED_DT = 1000 / 60

export const FLOOR = 0
export const WALL = 1

// The maze is ONE canonical layout (the original's maze is fixed); difficulty
// scales per maze through the spawn cadence, the robot mix and chaser pace.
// Six open rooms joined by single-cell doorways — the Berzerk room-and-
// corridor read — with the spawn room top-left and the gate bottom-right.
const ROOMS = [
    { x: 1, y: 1, w: 6, h: 5 },   // 0 A — top-left (you start here)
    { x: 8, y: 1, w: 7, h: 4 },   // 1 B — top-middle
    { x: 16, y: 1, w: 7, h: 5 },  // 2 C — top-right
    { x: 1, y: 8, w: 7, h: 6 },   // 3 D — bottom-left
    { x: 9, y: 9, w: 7, h: 6 },   // 4 E — bottom-middle
    { x: 17, y: 8, w: 6, h: 6 },  // 5 F — bottom-right (the gate)
]
const DOORS = [
    [7, 2], [15, 2],                                  // A-B, B-C
    [3, 6], [3, 7], [5, 6], [5, 7],                   // A-D (two doorways)
    [11, 5], [11, 6], [11, 7], [11, 8],               // B-E
    [19, 6], [19, 7],                                 // C-F
    [8, 10],                                          // D-E
    [16, 11],                                         // E-F
]
export const SPAWN_CELL = [2, 2]
export const EXIT_CELL = [22, 13]
const SPAWNS = [ // robot arrival cells (all floor)
    [7, 2], [15, 2], [3, 6], [11, 6], [19, 6], [5, 7], [8, 10], [16, 11],
    [4, 4], [12, 2], [20, 4], [3, 11], [12, 12], [21, 11],
]

// ---- the laws (literal numbers, audited by smileywallcheck) --------------
export const PLAYER_SPD = 2.3      // px per tick — faster than every robot
export const PLAYER_R = 8
export const BULLET_SPD = 6.5
export const EBULLET_SPD = 4.0
export const ROBOT_R = 8
export const ROBOT_KILL_D = 15     // contact death distance, robot
export const GRIN_R = 11
export const GRIN_KILL_D = 17
export const GRIN_SPD = 2.0        // slower than you — avoidable, never killable
export const GRIN_SPD_MAX = 3.0    // the approach law's cap: stalling feeds it
export const GRIN_AT = 480         // ticks of lingering in ONE room = 8 seconds
export const DEATH_TICKS = 70
export const CLEAR_TICKS = 90
export const MAZE_BONUS = 250
export const POINTS = { walker: 30, chaser: 60, shooter: 90 }
const ROBOT_SPD = { walker: 0.038, chaser: 0.045, shooter: 0.040 } // cells/tick
const SHOOTER_CD = 110             // ticks between shooter bolts (+ rng jitter)

export function cellCenter(c, r) {
    return { x: OX + c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 }
}

export function roomOf(c, r) {
    for (let i = 0; i < ROOMS.length; i++) {
        const rm = ROOMS[i]
        if (c >= rm.x && c < rm.x + rm.w && r >= rm.y && r < rm.y + rm.h) return i
    }
    return -1
}

export function cellOf(x, y) {
    return [Math.floor((x - OX) / CELL), Math.floor((y - OY) / CELL)]
}

function buildGrid() {
    const g = new Uint8Array(COLS * ROWS).fill(WALL)
    for (const rm of ROOMS) {
        for (let r = rm.y; r < rm.y + rm.h; r++) {
            for (let c = rm.x; c < rm.x + rm.w; c++) g[r * COLS + c] = FLOOR
        }
    }
    for (const [c, r] of DOORS) g[r * COLS + c] = FLOOR
    return g
}

// mulberry32, stepped by hand so the state stays a plain integer
function rnd(s) {
    s.rngState = (s.rngState + 0x6d2b79f5) >>> 0
    let t = s.rngState
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 11), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function isFloor(s, c, r) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false
    return s.grid[r * COLS + c] === FLOOR
}

function makeRobot(s, cell, type) {
    return {
        type, cell: [cell[0], cell[1]], target: [cell[0], cell[1]], t: 1,
        prev: null, fireCd: SHOOTER_CD + Math.floor(rnd(s) * 50),
    }
}

export function robotPos(rb) {
    const a = cellCenter(rb.cell[0], rb.cell[1])
    const b = cellCenter(rb.target[0], rb.target[1])
    return { x: a.x + (b.x - a.x) * rb.t, y: a.y + (b.y - a.y) * rb.t }
}

export function debugSpawn(s, type, c, r) {
    s.robots.push(makeRobot(s, [c, r], type))
}

export function makeGame({ seed = 1 } = {}) {
    const s = {
        seed: seed >>> 0,
        rngState: (seed >>> 0) || 1,
        tick: 0, score: 0, lives: 3, level: 1,
        phase: 'play', // play | dying | clearing | over
        grid: buildGrid(),
        player: { x: 0, y: 0, dir: [1, 0], moving: false, anim: 0, fireAnim: 0, axis: 'h', stuck: 0, lastReq: [0, 0] },
        bullet: null,
        ebullets: [],
        robots: [],
        grin: null,
        lingerRoom: -1, linger: 0, stall: 0, grinArmed: true,
        spawnTimer: 240, spawnCount: 0,
        deathTimer: 0, clearTimer: 0, spawnGrace: 0,
        wallVersion: 1,
        events: [],
        stats: { kills: 0, mazes: 0, grinSpawns: 0, deaths: 0 },
    }
    const p = cellCenter(SPAWN_CELL[0], SPAWN_CELL[1])
    s.player.x = p.x
    s.player.y = p.y
    return s
}

// ---- difficulty curve ----------------------------------------------------
function cadence(level) { return Math.max(330 - 45 * (level - 1), 140) }
function robotCap(level) { return Math.min(3 + level, 8) }
function chaserSpd(level) { return Math.min(ROBOT_SPD.chaser + 0.004 * (level - 1), 0.075) }

function pickType(s) {
    if (s.level === 1 && s.spawnCount < 5) return 'walker' // a clean first minute
    const shift = Math.min(0.08 * (s.level - 1), 0.3)
    const wWalker = Math.max(0.75 - shift, 0.25)
    const wChase = 0.15 + shift * 0.6
    const roll = rnd(s)
    if (roll < wWalker) return 'walker'
    if (roll < wWalker + wChase) return 'chaser'
    return 'shooter'
}

// ---- BFS over floor cells (shared by chasers and the exit path) -----------
function bfs(s, fromC, fromR) {
    const dist = new Int16Array(COLS * ROWS).fill(-1)
    const q = [fromR * COLS + fromC]
    dist[q[0]] = 0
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

function decideNext(s, rb, pdist) {
    const opts = neighbors(s, rb.cell[0], rb.cell[1])
    if (!opts.length) { rb.target = rb.cell; rb.t = 1; return }
    let pick = null
    if (rb.type === 'walker') {
        const forward = opts.filter(([c, r]) => !(rb.prev && rb.prev[0] === c && rb.prev[1] === r))
        const pool = forward.length ? forward : opts
        pick = pool[Math.floor(rnd(s) * pool.length)]
    } else if (pdist) {
        // chaser / shooter: walk the BFS gradient toward the player, no
        // immediate reversal unless the gradient forces it
        let best = Infinity
        for (const [c, r] of opts) {
            const d = pdist[r * COLS + c]
            if (d === -1) continue
            const back = rb.prev && rb.prev[0] === c && rb.prev[1] === r
            if (back && d > 0 && opts.length > 1) continue
            if (d < best) { best = d; pick = [c, r] }
        }
        if (!pick) {
            for (const [c, r] of opts) {
                const d = pdist[r * COLS + c]
                if (d !== -1 && d < best) { best = d; pick = [c, r] }
            }
        }
    }
    if (!pick) pick = opts[Math.floor(rnd(s) * opts.length)]
    rb.prev = rb.cell
    rb.cell = rb.target
    rb.target = pick
    rb.t = 0
}

function lineOfSight(s, c1, r1, c2, r2) {
    if (c1 === c2) {
        const lo = Math.min(r1, r2), hi = Math.max(r1, r2)
        for (let r = lo + 1; r < hi; r++) if (!isFloor(s, c1, r)) return false
        return true
    }
    if (r1 === r2) {
        const lo = Math.min(c1, c2), hi = Math.max(c1, c2)
        for (let c = lo + 1; c < hi; c++) if (!isFloor(s, c, r1)) return false
        return true
    }
    return false
}

function spawnGrin(s) {
    const corners = [
        [OX + GRIN_R + 2, OY + GRIN_R + 2],
        [OX + COLS * CELL - GRIN_R - 2, OY + GRIN_R + 2],
        [OX + GRIN_R + 2, OY + ROWS * CELL - GRIN_R - 2],
        [OX + COLS * CELL - GRIN_R - 2, OY + ROWS * CELL - GRIN_R - 2],
    ]
    let best = corners[0], bd = -1
    for (const [cx, cy] of corners) {
        const d = (cx - s.player.x) ** 2 + (cy - s.player.y) ** 2
        if (d > bd) { bd = d; best = [cx, cy] }
    }
    const vx = s.player.x > best[0] ? GRIN_SPD : -GRIN_SPD
    const vy = s.player.y > best[1] ? GRIN_SPD : -GRIN_SPD
    s.grin = { x: best[0], y: best[1], vx, vy, spd: GRIN_SPD }
    s.stats.grinSpawns++
    s.events.push({ t: 'grinSpawn', x: best[0], y: best[1] })
    s.events.push({ t: 'voice', id: 'danger' })
    s.events.push({ t: 'voice', id: 'grin' })
}

function die(s, by) {
    s.phase = 'dying'
    s.deathTimer = DEATH_TICKS
    s.lives--
    s.stats.deaths++
    s.bullet = null
    s.ebullets = []
    s.events.push({ t: 'death', x: s.player.x, y: s.player.y, by })
    if (s.lives <= 0) s.events.push({ t: 'voice', id: 'why' })
    else if (s.stats.deaths % 2 === 0) s.events.push({ t: 'voice', id: 'taunt' })
}

function nextLevel(s) {
    s.level++
    s.grid = buildGrid() // a fresh maze — breached walls seal again
    s.wallVersion++
    s.robots = []
    s.ebullets = []
    s.bullet = null
    s.grin = null
    s.lingerRoom = -1
    s.linger = 0
    s.stall = 0
    s.grinArmed = true
    s.spawnCount = 0
    s.spawnTimer = cadence(s.level)
    s.spawnGrace = 120
    const p = cellCenter(SPAWN_CELL[0], SPAWN_CELL[1])
    s.player.x = p.x
    s.player.y = p.y
    s.phase = 'play'
}

// ---- circle vs wall-grid movement (axis-separated) -------------------------
function hitsWall(s, x, y, rad) {
    const c0 = Math.floor((x - rad - OX) / CELL), c1 = Math.floor((x + rad - OX) / CELL)
    const r0 = Math.floor((y - rad - OY) / CELL), r1 = Math.floor((y + rad - OY) / CELL)
    for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
            if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true
            if (s.grid[r * COLS + c] !== WALL) continue
            // circle vs cell AABB
            const nx = Math.max(OX + c * CELL, Math.min(x, OX + (c + 1) * CELL))
            const ny = Math.max(OY + r * CELL, Math.min(y, OY + (r + 1) * CELL))
            if ((x - nx) ** 2 + (y - ny) ** 2 < rad * rad) return true
        }
    }
    return false
}

function movePlayer(s, dx, dy) {
    const p = s.player
    if (dx) {
        const nx = p.x + dx * PLAYER_SPD
        if (!hitsWall(s, nx, p.y, PLAYER_R)) p.x = nx
    }
    if (dy) {
        const ny = p.y + dy * PLAYER_SPD
        if (!hitsWall(s, p.x, ny, PLAYER_R)) p.y = ny
    }
}

// ---- one tick --------------------------------------------------------------
export function step(s, pad) {
    if (s.phase === 'over') return
    s.tick++
    const p = s.player

    if (s.phase === 'dying') {
        s.deathTimer--
        if (s.deathTimer <= 0) {
            if (s.lives <= 0) {
                s.phase = 'over'
                s.events.push({ t: 'gameOver' })
            } else {
                const c = cellCenter(SPAWN_CELL[0], SPAWN_CELL[1])
                p.x = c.x; p.y = c.y
                p.dir = [1, 0]; p.moving = false; p.axis = 'h'
                s.spawnGrace = 90
                s.lingerRoom = -1; s.linger = 0
                s.phase = 'play'
            }
        }
        return
    }
    if (s.phase === 'clearing') {
        s.clearTimer--
        if (s.clearTimer <= 0) nextLevel(s)
        return
    }

    if (s.spawnGrace > 0) s.spawnGrace--
    if (p.fireAnim > 0) p.fireAnim--

    // -- movement: 4-way, horizontal wins ties unless you were already vertical
    const px = (pad.right ? 1 : 0) - (pad.left ? 1 : 0)
    const py = (pad.down ? 1 : 0) - (pad.up ? 1 : 0)
    let dx = 0, dy = 0
    if (px && py) {
        if (p.axis === 'h') dx = px; else dy = py
    } else if (px) { dx = px; p.axis = 'h' } else if (py) { dy = py; p.axis = 'v' }
    p.moving = !!(dx || dy)
    const ox = p.x, oy = p.y
    if (p.moving) {
        p.anim++
        p.dir = dx ? [Math.sign(dx), 0] : [0, Math.sign(dy)]
        movePlayer(s, dx, dy)
    }
    // the doorway-corner law, made visible: a requested move that went
    // nowhere (the circle clipped a wall corner) counts; the autopilot uses
    // it to square up or back out instead of pushing the same corner forever
    p.lastReq = [dx, dy]
    if (p.moving && p.x === ox && p.y === oy) p.stuck++
    else p.stuck = 0
    // the approach law's clock: a runner who is not moving is stalled
    if (p.moving) s.stall = 0
    else s.stall++

    // -- fire: ONE shot at a time — the bolt must die before the next leaves
    if (pad.a && !s.bullet) {
        const [fx, fy] = p.dir
        s.bullet = {
            x: p.x + fx * (PLAYER_R + 2), y: p.y + fy * (PLAYER_R + 2),
            vx: fx * BULLET_SPD, vy: fy * BULLET_SPD,
        }
        p.fireAnim = 10
        s.events.push({ t: 'shot', x: p.x, y: p.y })
    }

    // -- the player's bolt: breaks walls, kills robots, passes through Grin
    if (s.bullet) {
        const b = s.bullet
        b.x += b.vx; b.y += b.vy
        const [bc, br] = cellOf(b.x, b.y)
        if (bc < 0 || br < 0 || bc >= COLS || br >= ROWS || s.grid[br * COLS + bc] === WALL) {
            if (bc >= 0 && br >= 0 && bc < COLS && br < ROWS && s.grid[br * COLS + bc] === WALL) {
                s.grid[br * COLS + bc] = FLOOR
                s.wallVersion++
                s.events.push({ t: 'wallBreak', x: OX + bc * CELL + CELL / 2, y: OY + br * CELL + CELL / 2 })
            }
            s.bullet = null
        } else {
            let hit = false
            for (let i = 0; i < s.robots.length; i++) {
                const rp = robotPos(s.robots[i])
                if ((rp.x - b.x) ** 2 + (rp.y - b.y) ** 2 < 11 * 11) {
                    s.score += POINTS[s.robots[i].type]
                    s.stats.kills++
                    s.events.push({ t: 'robotDie', x: rp.x, y: rp.y, type: s.robots[i].type })
                    s.robots.splice(i, 1)
                    s.bullet = null
                    hit = true
                    break
                }
            }
            if (!hit && (b.x < OX - 20 || b.y < OY - 20 || b.x > OX + COLS * CELL + 20 || b.y > OY + ROWS * CELL + 20)) {
                s.bullet = null
            }
        }
    }

    // -- robots: cell-to-cell march, contact kills, shooters fire on line
    let pdist = null
    if (s.robots.some((rb) => rb.type !== 'walker')) {
        const [pc, pr] = cellOf(p.x, p.y)
        pdist = bfs(s, pc, pr)
    }
    for (const rb of s.robots) {
        const spd = rb.type === 'chaser' ? chaserSpd(s.level) : ROBOT_SPD[rb.type]
        rb.t += spd
        if (rb.t >= 1) {
            rb.t = 1
            decideNext(s, rb, pdist)
        }
        if (rb.type === 'shooter') {
            if (rb.fireCd > 0) rb.fireCd--
            else {
                const rp = robotPos(rb)
                const [rc, rr] = rb.cell
                const [pc, pr] = cellOf(p.x, p.y)
                if ((rc === pc || rr === pr) && lineOfSight(s, rc, rr, pc, pr)) {
                    const d = Math.hypot(p.x - rp.x, p.y - rp.y)
                    if (d < 7 * CELL && s.spawnGrace <= 0) {
                        const ux = (p.x - rp.x) / (d || 1), uy = (p.y - rp.y) / (d || 1)
                        s.ebullets.push({ x: rp.x, y: rp.y, vx: ux * EBULLET_SPD, vy: uy * EBULLET_SPD })
                        rb.fireCd = SHOOTER_CD + Math.floor(rnd(s) * 50)
                        s.events.push({ t: 'eshot', x: rp.x, y: rp.y })
                    }
                }
            }
        }
        if (s.spawnGrace <= 0 && s.phase === 'play') {
            const rp = robotPos(rb)
            if ((rp.x - p.x) ** 2 + (rp.y - p.y) ** 2 < ROBOT_KILL_D * ROBOT_KILL_D) {
                die(s, 'robot')
                return
            }
        }
    }

    // -- enemy bolts
    for (let i = s.ebullets.length - 1; i >= 0; i--) {
        const b = s.ebullets[i]
        b.x += b.vx; b.y += b.vy
        const [bc, br] = cellOf(b.x, b.y)
        if (bc < 0 || br < 0 || bc >= COLS || br >= ROWS || s.grid[br * COLS + bc] === WALL) {
            s.ebullets.splice(i, 1)
            continue
        }
        if (s.spawnGrace <= 0 && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 12 * 12) {
            s.ebullets.splice(i, 1)
            die(s, 'bolt')
            return
        }
    }

    // -- the Grin: the linger timer. Stand in ONE room for GRIN_AT ticks and
    // he arrives — through walls, unshooting-able, and he never leaves alone.
    if (s.grin) {
        const o = s.grin
        // the approach law: stall and the Grin speeds up; move and it settles
        if (s.stall > 60) o.spd = Math.min(o.spd + 0.05, GRIN_SPD_MAX)
        else o.spd = Math.max(o.spd - 0.2, GRIN_SPD)
        const k = o.spd / GRIN_SPD
        o.x += o.vx * k; o.y += o.vy * k
        const minX = OX + GRIN_R + 1, maxX = OX + COLS * CELL - GRIN_R - 1
        const minY = OY + GRIN_R + 1, maxY = OY + ROWS * CELL - GRIN_R - 1
        if (o.x < minX) { o.x = minX; o.vx = Math.abs(o.vx) }
        if (o.x > maxX) { o.x = maxX; o.vx = -Math.abs(o.vx) }
        if (o.y < minY) { o.y = minY; o.vy = Math.abs(o.vy) }
        if (o.y > maxY) { o.y = maxY; o.vy = -Math.abs(o.vy) }
        if (s.spawnGrace <= 0 && (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < GRIN_KILL_D * GRIN_KILL_D) {
            die(s, 'grin')
            return
        }
    } else if (s.grinArmed) {
        const [pc, pr] = cellOf(p.x, p.y)
        const room = roomOf(pc, pr)
        if (room !== s.lingerRoom) {
            s.lingerRoom = room
            s.linger = 0
            s.grinArmed = true
        } else {
            s.linger++
            if (s.linger >= GRIN_AT) {
                spawnGrin(s)
                s.grinArmed = false
            }
        }
    }

    // -- the stream: robots arrive on a cadence, away from you, with a voice
    s.spawnTimer--
    if (s.spawnTimer <= 0) {
        s.spawnTimer = cadence(s.level)
        if (s.robots.length < robotCap(s.level) && s.spawnGrace <= 0) {
            const [pc, pr] = cellOf(p.x, p.y)
            const far = SPAWNS.filter(([c, r]) => Math.abs(c - pc) + Math.abs(r - pr) >= 5)
            if (far.length) {
                const spot = far[Math.floor(rnd(s) * far.length)]
                const type = pickType(s)
                s.robots.push(makeRobot(s, spot, type))
                s.spawnCount++
                const sc = cellCenter(spot[0], spot[1])
                s.events.push({ t: 'spawn', x: sc.x, y: sc.y, type })
                if (s.spawnCount % 3 === 0) s.events.push({ t: 'voice', id: 'coming' })
            }
        }
    }

    // -- the gate
    const [pc, pr] = cellOf(p.x, p.y)
    if (pc === EXIT_CELL[0] && pr === EXIT_CELL[1]) {
        s.phase = 'clearing'
        s.clearTimer = CLEAR_TICKS
        s.score += MAZE_BONUS
        s.stats.mazes++
        s.events.push({ t: 'mazeClear', x: p.x, y: p.y })
        s.events.push({ t: 'voice', id: 'victory' })
    }
}

// ---- the hash --------------------------------------------------------------
export function stateHash(s) {
    let h = 0x811c9dc5
    const put = (v) => {
        h ^= Math.round(v * 100) | 0
        h = Math.imul(h, 0x01000193)
    }
    put(s.tick); put(s.score); put(s.lives); put(s.level)
    put(s.phase === 'play' ? 0 : s.phase === 'dying' ? 1 : s.phase === 'clearing' ? 2 : 3)
    put(s.player.x); put(s.player.y); put(s.player.dir[0]); put(s.player.dir[1])
    put(s.bullet ? s.bullet.x : -999); put(s.bullet ? s.bullet.y : -999)
    put(s.ebullets.length)
    for (const b of s.ebullets) { put(b.x); put(b.y) }
    put(s.robots.length)
    for (const rb of s.robots) {
        const rp = robotPos(rb)
        put(POINTS[rb.type]); put(rp.x); put(rp.y); put(rb.t)
    }
    put(s.grin ? s.grin.x : -999); put(s.grin ? s.grin.y : -999); put(s.grin ? s.grin.spd : -999)
    put(s.linger); put(s.stall); put(s.spawnTimer); put(s.spawnGrace); put(s.wallVersion); put(s.rngState)
    return h >>> 0
}