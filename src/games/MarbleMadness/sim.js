// MARBLE MADNESS — pure simulation. step(gs, input), zero Math.random(): the
// clock, the pendulums, the wave and every hazard phase are functions of gs.tick,
// so scripts/marblecheck.mjs can audit the rules and replay the pilot run
// hash-for-hash in plain Node.
//
// The load-bearing rules (the ones the harness pins):
//   - arrows are ACCELERATION, not velocity: inertia, friction, and gravity
//     along the fall-line of the heightmap; SILLY flips the slope sign.
//   - the void under the marble, or a landing BREAKDROP or more tile-steps
//     below the ledge you left, shatters the marble (a life).
//   - the clock runs per race; leftover seconds ride along: the next race's
//     clock = its base + what you saved, and the saved time banks as
//     secs * 100 * (race+1). Practice's clock expiring only restarts it.
//   - steelie rams (knockback, not a kill — the cliff does the killing),
//     acid slinkies kill, green slinkies bounce, munchers eat you when the
//     jaw closes, hammers crush you under the strike, the wave hurls you.

import { RACES, GRID, BREAKDROP, WIN_BONUS, EXTRA_LIFE, buildHeights } from './levels.js'
import { trampVz } from './trampoline.js'

export { RACES, GRID, BREAKDROP }

export const CFG = {
    acc: 0.005,           // tiles/tick² from the trackball
    fric: 0.992,
    brakeBoost: 1.8,     // pushing against the roll is a hard reverse
    brakeFric: 0.96,     // pushing against the roll stops you, eventually
    slopeK: 0.004,        // gravity along d(z)/d(tile)
    sillyBias: 0.0009,    // SILLY extra pull toward the far edge
    maxV: 0.24,
    grav: 0.012,          // vz decay while airborne (tiles/tick²)
    steelSpeed: 0.062,
    steelR: 0.85, knock: 0.10,
    hammerR: 0.42, hammerLow: 0.65, hammerReach: 1.8, hammerW: 0.035,
    munchR: 0.9, munchCycle: 200, munchSnap: 120, munchHold: 15,
    slinkyR: 0.55, slinkyUp: 0.32,
    throwVX: 0.10, throwVZ: 0.30,
    // (the uniform landing constant retired #1758 item 5 — the spring now
    //  lives in trampoline.js and varies per section height)
    goalR: 1.0,
    deathT: 90, clearT: 130,
    maxLives: 5,
    respawnInvuln: 90,
    // #9520 gap 6: ticks a shattered rival waits before re-seating at the
    // start (rival-local — the world never freezes for a rival death).
    rivalRespawn: 60,
}

function fnv(str) {
    let h = 0x811c9dc5
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
    return h.toString(16)
}

// ---------------------------------------------------------------- terrain ----
export function cellAt(gs, x, y) {
    const c = Math.floor(x), r = Math.floor(y)
    if (r < 0 || c < 0 || r >= GRID || c >= GRID) return null
    return gs.heights[r][c]
}

export function waveZ(gs, x, y) {
    let z = 0
    for (const w of gs.waves) {
        if (x < w.x0 || x > w.x1 + 1 || y < w.y0 || y > w.y1 + 1) continue
        const s = Math.sin((x - gs.tick * w.speed * 2) * 0.55)
        if (s > 0) z = Math.max(z, s * w.amp)
    }
    return z
}

// bilinear ground height at continuous (x,y); null when the local cell is void.
// Void neighbors clamp to the current cell's height so the marble rolls to the
// lip before the void check catches it.
export function groundAt(gs, x, y) {
    const z0 = cellAt(gs, x, y)
    if (z0 == null || z0 < 0) return null
    const c = Math.floor(x), r = Math.floor(y)
    let gx = x - (c + 0.5), gy = y - (r + 0.5)
    const zc = z0 + waveZ(gs, x, y)
    let z = zc
    if (gx !== 0) {
        const nc = c + Math.sign(gx)
        const nz = nc >= 0 && nc < GRID && gs.heights[r][nc] >= 0 ? gs.heights[r][nc] + waveZ(gs, nc + 0.5, y) : z0
        z += (nz - z0) * Math.abs(gx)
    }
    if (gy !== 0) {
        const nr = r + Math.sign(gy)
        const nz = nr >= 0 && nr < GRID && gs.heights[nr][c] >= 0 ? gs.heights[nr][c] + waveZ(gs, x, nr + 0.5) : z0
        z += (nz - z0) * Math.abs(gy)
    }
    return z
}

const solidCell = (gs, r, c) => r >= 0 && c >= 0 && r < GRID && c < GRID && gs.heights[r][c] >= 0
// walkable step between solid cells (planner + steelie pathing predicate)
export const stepOk = (gs, r1, c1, r2, c2) =>
    solidCell(gs, r1, c1) && solidCell(gs, r2, c2) && Math.abs(gs.heights[r2][c2] - gs.heights[r1][c1]) <= 2

// ---------------------------------------------------------------- setup ----
export function makeGame(seed = 0) {
    const gs = {
        seed, tick: 0, raceIdx: 0, score: 0, lives: 3,
        phase: 'play', phaseT: 0, end: null, events: [],
        timeT: 0, carry: 0, secsWarned: -1, upTo: EXTRA_LIFE,
        clears: 0, deaths: 0,
        heights: null, waves: [], race: null,
        m: null, steelies: [], munchers: [], slinkies: [], hammers: [], knockT: 0,
        invulnT: 0,
        // #9520 gap 6: the second seat. Solo keeps rival null forever — every
        // rival path in this file is gated on it, so the solo sim (and its
        // pinned hashes) are bit-identical to the one-marble build.
        withRival: false, rival: null,
    }
    loadRace(gs, 0, 0)
    return gs
}

// #9520 gap 6: seat the second marble. The shell calls this right after
// makeGame (the first loadRace already ran); every later loadRace — race
// transitions, restarts, practice restarts — re-seats it through withRival.
export function seatRival(gs) {
    gs.withRival = true
    spawnRival(gs)
}

function spawnRival(gs) {
    const R = RACES[gs.raceIdx]
    gs.rival = { x: R.start.c + 0.5, y: R.start.r + 0.5, vx: 0, vy: 0, z: gs.heights[R.start.r][R.start.c], vz: 0, air: false, zFrom: 0, dir: [1, 1], invulnT: CFG.respawnInvuln, dead: false, respawnT: 0 }
}

function loadRace(gs, idx, carryTicks) {
    gs.raceIdx = idx
    gs.race = RACES[idx]
    gs.heights = buildHeights(idx)
    gs.waves = (RACES[idx].waves || []).map((w) => ({ ...w }))
    gs.timeT = RACES[idx].time * 60 + carryTicks
    gs.carry = carryTicks
    gs.secsWarned = -1
    gs.phase = 'play'; gs.phaseT = 0
    gs.m = { x: RACES[idx].start.c + 0.5, y: RACES[idx].start.r + 0.5, vx: 0, vy: 0, z: gs.heights[RACES[idx].start.r][RACES[idx].start.c], vz: 0, air: false, zFrom: 0, dir: [1, 1] }
    gs.steelies = (RACES[idx].steelies || []).map((s) => ({ x: s.c + 0.5, y: s.r + 0.5, hx: s.c + 0.5, hy: s.r + 0.5, vx: 0, vy: 0 }))
    gs.munchers = (RACES[idx].munchers || []).map((mo) => ({ c: mo.c, r: mo.r, phase: mo.phase }))
    gs.slinkies = (RACES[idx].slinkies || []).map((s) => ({ c: s.c, r: s.r, acid: !!s.acid, cool: 0 }))
    gs.hammers = (RACES[idx].hammers || []).map((h) => ({ c: h.c, r: h.r, phase: h.phase }))
    gs.invulnT = CFG.respawnInvuln
    // #9520 gap 6: every race start (transitions, practice restarts) re-seats
    // the rival at the new start with fresh invulnerability.
    if (gs.withRival) spawnRival(gs)
}

// screen-space push -> world-space direction. Keys are unit screen vectors
// scaled by the iso diamond (sx=6*(x-y), sy=3*(x+y)); the inverse maps
// left+down to true south, right+down to true south-east.
export function screenToWorld(ix, iy) {
    const wx = (ix + iy) / 2
    const wy = (iy - ix) / 2
    const n = Math.hypot(wx, wy) || 1
    return [wx / n, wy / n]
}

// ---------------------------------------------------------------- death ----
// #9520 gap 6: `m` defaults to the player marble, so every pre-existing call
// site is unchanged. A rival death is rival-local: no lives, no phase machine,
// no world freeze — updateRival's respawnT countdown re-seats it instead.
function killMarble(gs, how, m = gs.m) {
    if (gs.phase !== 'play') return
    if (m === gs.rival) {
        if (m.dead || m.invulnT > 0) return
        m.dead = true; m.respawnT = CFG.rivalRespawn
        m.vx = 0; m.vy = 0; m.vz = 0; m.air = false
        gs.events.push({ type: 'shatter', how, who: 'rival', x: m.x, y: m.y, z: m.z })
        return
    }
    if (gs.invulnT > 0) return
    gs.deaths++
    gs.lives--
    gs.phase = 'dying'
    gs.phaseT = CFG.deathT
    gs.events.push({ type: 'shatter', how, lives: gs.lives, x: gs.m.x, y: gs.m.y, z: gs.m.z })
}

function respawn(gs) {
    if (gs.lives <= 0) { gs.end = 'over'; gs.events.push({ type: 'over' }); return }
    const R = RACES[gs.raceIdx]
    gs.m = { x: R.start.c + 0.5, y: R.start.r + 0.5, vx: 0, vy: 0, z: gs.heights[R.start.r][R.start.c], vz: 0, air: false, zFrom: 0, dir: [1, 1] }
    // #9520 gap 6: a player death re-seats both marbles at the start — the
    // rival owes the player the same fair beat it owes itself.
    if (gs.withRival) spawnRival(gs)
    gs.phase = 'play'
    gs.events.push({ type: 'respawn', race: gs.raceIdx })
}

function addScore(gs, pts) {
    gs.score += pts
    if (gs.score >= gs.upTo) { gs.lives = Math.min(CFG.maxLives, gs.lives + 1); gs.upTo += EXTRA_LIFE; gs.events.push({ type: '1up' }) }
}

// ---------------------------------------------------------------- hazards ----
function updateSteelies(gs) {
    // #9520 gap 6: with a rival seated the hunt has two bodies — each steelie
    // chases the NEAREST live marble (a dead rival is scenery). Solo keeps
    // exactly one target, so the old behaviour is byte-identical.
    const R = gs.rival && !gs.rival.dead ? gs.rival : null
    for (const s of gs.steelies) {
        let m = gs.m
        if (R && Math.hypot(R.x - s.x, R.y - s.y) < Math.hypot(gs.m.x - s.x, gs.m.y - s.y)) m = R
        // a steelie holds its post: it chases what strays near, but will not
        // leave its stretch of the course (and climbs no more than one step)
        const homeD = Math.hypot(m.x - s.hx, m.y - s.hy)
        const chasing = homeD < 9
        const tx = chasing ? m.x : s.hx
        const ty = chasing ? m.y : s.hy
        const dx = tx - s.x, dy = ty - s.y
        const d = Math.hypot(dx, dy) || 1
        let ux = dx / d, uy = dy / d
        const sr = Math.floor(s.y), sc = Math.floor(s.x)
        const nx = s.x + ux * CFG.steelSpeed, ny = s.y + uy * CFG.steelSpeed
        if (!steelStep(gs, sr, sc, Math.floor(ny), Math.floor(nx))) {
            if (steelStep(gs, sr, sc, sr, Math.floor(nx))) uy = 0
            else if (steelStep(gs, sr, sc, Math.floor(ny), sc)) ux = 0
            else { ux = 0; uy = 0 }
        }
        s.vx = ux * CFG.steelSpeed; s.vy = uy * CFG.steelSpeed
        s.x += s.vx; s.y += s.vy
        const pdx = m.x - s.x, pdy = m.y - s.y
        const pd = Math.hypot(pdx, pdy) || 1
        if (pd < CFG.steelR && gs.phase === 'play') {
            const kx = pdx / pd, ky = pdy / pd
            if (gs.knockT <= 0) {
                m.vx += kx * CFG.knock; m.vy += ky * CFG.knock
                if (!m.air) m.vz = Math.max(m.vz, 0.10)
                gs.knockT = 40
                gs.events.push({ type: 'steelieHit', x: m.x, y: m.y, ...(m === gs.rival ? { who: 'rival', z: m.z } : {}) })
            }
            // equal and opposite: the two marbles part, no cannon-fodder cornering
            const sxn = s.x - kx * 0.5, syn = s.y - ky * 0.5
            const nr = Math.floor(syn), ncol = Math.floor(sxn)
            if (steelStep(gs, sr, sc, nr, ncol)) { s.x = sxn; s.y = syn }
        }
    }
}

const steelStep = (gs, r1, c1, r2, c2) =>
    solidCell(gs, r1, c1) && solidCell(gs, r2, c2) && Math.abs(gs.heights[r2][c2] - gs.heights[r1][c1]) <= 1

function updateHammers(gs) {
    const m = gs.m
    for (const h of gs.hammers) {
        const ang = Math.sin((gs.tick + h.phase) * CFG.hammerW) * 1.9
        const hx = h.c + 0.5 + Math.sin(ang) * CFG.hammerReach
        const hy = h.r + 0.5
        const low = Math.abs(ang) < CFG.hammerLow
        h.hx = hx; h.hy = hy; h.low = low
        if (low && !m.air && Math.hypot(m.x - hx, m.y - hy) < CFG.hammerR) killMarble(gs, 'hammer')
        // #9520 gap 6: the swing does not know whose marble it is
        const R = gs.rival
        if (R && !R.dead && !R.air && Math.hypot(R.x - hx, R.y - hy) < CFG.hammerR) killMarble(gs, 'hammer', R)
    }
}

function updateMunchers(gs) {
    const m = gs.m
    for (const mo of gs.munchers) {
        const ph = (gs.tick + mo.phase) % CFG.munchCycle
        mo.open = ph < CFG.munchSnap
        mo.snapping = ph >= CFG.munchSnap && ph < CFG.munchSnap + CFG.munchHold
        if (ph === CFG.munchSnap && Math.hypot(m.x - (mo.c + 0.5), m.y - (mo.r + 0.5)) < CFG.munchR) killMarble(gs, 'munch')
        // #9520 gap 6: the jaw snaps on both marbles alike
        const R = gs.rival
        if (ph === CFG.munchSnap && R && !R.dead && Math.hypot(R.x - (mo.c + 0.5), R.y - (mo.r + 0.5)) < CFG.munchR) killMarble(gs, 'munch', R)
    }
}

function updateSlinkies(gs) {
    const m = gs.m
    const R = gs.rival
    for (const s of gs.slinkies) {
        if (s.cool > 0) { s.cool--; continue }
        if (Math.hypot(m.x - (s.c + 0.5), m.y - (s.r + 0.5)) < CFG.slinkyR && !m.air) {
            if (s.acid) { killMarble(gs, 'acid'); return }
            s.cool = 30
            m.vz = CFG.slinkyUp
            m.vx *= 1.15; m.vy *= 1.15
            gs.events.push({ type: 'bounce', x: m.x, y: m.y })
        }
        // #9520 gap 6: the rival feels the same slinkies — acid kills it
        // (rival-local, the loop continues), green bounces it. The cooldown is
        // shared, so one slinky serves one bounce per 30 ticks for both.
        if (R && !R.dead && s.cool <= 0 && Math.hypot(R.x - (s.c + 0.5), R.y - (s.r + 0.5)) < CFG.slinkyR && !R.air) {
            if (s.acid) { killMarble(gs, 'acid', R); continue }
            s.cool = 30
            R.vz = CFG.slinkyUp
            R.vx *= 1.15; R.vy *= 1.15
            gs.events.push({ type: 'bounce', x: R.x, y: R.y, who: 'rival' })
        }
    }
}

function updateWave(gs) {
    const m = gs.m
    const R = gs.rival
    const inBand = (mm, w) => mm.x >= w.x0 + 0.5 && mm.x <= w.x1 + 0.5 && mm.y >= w.y0 + 0.5 && mm.y <= w.y1 + 0.5
    for (const w of gs.waves) {
        // the player (air skips the swell, as before)
        if (!m.air && inBand(m, w)) {
            const s = Math.sin((m.x - gs.tick * w.speed * 2) * 0.55)
            const prev = Math.sin((m.x - (gs.tick - 1) * w.speed * 2) * 0.55)
            if (prev <= 0.97 && s > 0.97) {
                m.vx += w.dir * CFG.throwVX
                m.vz = CFG.throwVZ
                gs.events.push({ type: 'throw', x: m.x, y: m.y })
            }
        }
        // #9520 gap 6: the rival rides the same swell
        if (R && !R.dead && !R.air && inBand(R, w)) {
            const s = Math.sin((R.x - gs.tick * w.speed * 2) * 0.55)
            const prev = Math.sin((R.x - (gs.tick - 1) * w.speed * 2) * 0.55)
            if (prev <= 0.97 && s > 0.97) {
                R.vx += w.dir * CFG.throwVX
                R.vz = CFG.throwVZ
                gs.events.push({ type: 'throw', x: R.x, y: R.y, who: 'rival' })
            }
        }
    }
}

// ---------------------------------------------------------------- marble ----
function updateMarble(gs, inp) {
    const m = gs.m
    if (gs.invulnT > 0) gs.invulnT--
    let ix = 0, iy = 0
    if (inp.left) ix -= 1
    if (inp.right) ix += 1
    if (inp.up) iy -= 1
    if (inp.down) iy += 1
    const e = 0.25
    const gz = groundAt(gs, m.x, m.y)

    let ax = 0, ay = 0
    if (!m.air) {
        if (gz == null) {
            m.air = true; m.zFrom = m.z; m.vz = Math.min(m.vz, 0)
            gs.events.push({ type: 'overEdge', x: m.x, y: m.y })
        } else {
            const an = inp.analog
            const amag = an ? Math.hypot(an.x, an.y) : 0
            if (an && amag > 0.05) {
                // Analog push (the trackball, #290 step 4): projected direction
                // scaled by the push magnitude — at full push this is exactly the
                // digital force, with proportional force in between. Takes priority
                // over the arrows, which the same stick also emits digitally.
                const [wx, wy] = screenToWorld(an.x, an.y)
                ax += wx * amag * CFG.acc; ay += wy * amag * CFG.acc
                m.dir = [Math.sign(wx) || m.dir[0], Math.sign(wy) || m.dir[1]]
            } else if (ix !== 0 || iy !== 0) {
                const [wx, wy] = screenToWorld(ix, iy)
                ax += wx * CFG.acc; ay += wy * CFG.acc
                m.dir = [Math.sign(wx) || m.dir[0], Math.sign(wy) || m.dir[1]]
            }
            const gx = (groundAt(gs, m.x + e, m.y) ?? gz) - (groundAt(gs, m.x - e, m.y) ?? gz)
            const gy = (groundAt(gs, m.x, m.y + e) ?? gz) - (groundAt(gs, m.x, m.y - e) ?? gz)
            const sg = gs.race.reversed ? 1 : -1 // SILLY falls uphill
            ax += sg * gx * CFG.slopeK
            ay += sg * gy * CFG.slopeK
            if (gs.race.reversed) ay -= CFG.sillyBias
            if (ax * m.vx + ay * m.vy < 0) { ax *= CFG.brakeBoost; ay *= CFG.brakeBoost }
            m.vx += ax; m.vy += ay
            m.z = gz
        }
    } else {
        m.vz -= CFG.grav
        m.z += m.vz
        const g = groundAt(gs, m.x, m.y)
        if (g != null && m.vz < 0 && m.z <= g + 0.02) {
            const drop = m.zFrom - g
            if (drop > BREAKDROP) { killMarble(gs, 'shatter'); return }
            m.z = g; m.air = false; m.vz = 0
            if (gs.race.reversed && drop > 0) {
                // SILLY floors are trampolines, and the spring is per-section:
                // harder the higher the landing cell (#1758 item 5). Launch the
                // arc from the ground itself — zFrom = g means the arc's own
                // return lands with drop 0, so one spring per cliff-drop.
                const bv = trampVz(drop, g, CFG.grav)
                if (bv > 0) { m.air = true; m.zFrom = g; m.z = g; m.vz = bv }
            }
            gs.events.push({ type: 'land', drop })
        } else if (g == null && m.z <= -1.5) {
            killMarble(gs, 'void')
            return
        }
    }
    const braking = ax * m.vx + ay * m.vy < 0
    m.vx *= braking ? CFG.brakeFric : CFG.fric
    m.vy *= braking ? CFG.brakeFric : CFG.fric
    const sp = Math.hypot(m.vx, m.vy)
    if (sp > CFG.maxV) { m.vx *= CFG.maxV / sp; m.vy *= CFG.maxV / sp }
    const nx = m.x + m.vx, ny = m.y + m.vy
    // off the grid edge is the void
    if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) { killMarble(gs, 'void'); return }
    m.x = nx; m.y = ny
    if (!m.air) {
        const g2 = groundAt(gs, m.x, m.y)
        if (g2 != null) m.z = g2
    }
}

// #9520 gap 6: the rival marble runs the player's terrain physics — duplicated
// rather than parameterised because updateMarble is coupled to gs.invulnT and
// the phase machine, and the rival owes neither. Rival death is rival-local
// (killMarble's rival branch): the respawnT countdown here re-seats it at the
// start with fresh invulnerability. The rival never scores and never clears —
// checkGoal owns its goal check (rivalWon). Input arrives on the input object
// from the shell; sim.js never imports the planner (that cycle is the reason).
function updateRival(gs, inp) {
    const r = gs.rival
    if (r.dead) {
        if (--r.respawnT <= 0) {
            const R = RACES[gs.raceIdx]
            r.x = R.start.c + 0.5; r.y = R.start.r + 0.5
            r.vx = 0; r.vy = 0; r.z = gs.heights[R.start.r][R.start.c]; r.vz = 0
            r.air = false; r.zFrom = 0; r.dir = [1, 1]
            r.dead = false; r.invulnT = CFG.respawnInvuln
        }
        return
    }
    if (r.invulnT > 0) r.invulnT--
    let ix = 0, iy = 0
    if (inp.left) ix -= 1
    if (inp.right) ix += 1
    if (inp.up) iy -= 1
    if (inp.down) iy += 1
    const e = 0.25
    const gz = groundAt(gs, r.x, r.y)

    let ax = 0, ay = 0
    if (!r.air) {
        if (gz == null) {
            r.air = true; r.zFrom = r.z; r.vz = Math.min(r.vz, 0)
            gs.events.push({ type: 'overEdge', x: r.x, y: r.y, who: 'rival' })
        } else {
            const an = inp.analog
            const amag = an ? Math.hypot(an.x, an.y) : 0
            if (an && amag > 0.05) {
                const [wx, wy] = screenToWorld(an.x, an.y)
                ax += wx * amag * CFG.acc; ay += wy * amag * CFG.acc
                r.dir = [Math.sign(wx) || r.dir[0], Math.sign(wy) || r.dir[1]]
            } else if (ix !== 0 || iy !== 0) {
                const [wx, wy] = screenToWorld(ix, iy)
                ax += wx * CFG.acc; ay += wy * CFG.acc
                r.dir = [Math.sign(wx) || r.dir[0], Math.sign(wy) || r.dir[1]]
            }
            const gx = (groundAt(gs, r.x + e, r.y) ?? gz) - (groundAt(gs, r.x - e, r.y) ?? gz)
            const gy = (groundAt(gs, r.x, r.y + e) ?? gz) - (groundAt(gs, r.x, r.y - e) ?? gz)
            const sg = gs.race.reversed ? 1 : -1 // SILLY falls uphill
            ax += sg * gx * CFG.slopeK
            ay += sg * gy * CFG.slopeK
            if (gs.race.reversed) ay -= CFG.sillyBias
            if (ax * r.vx + ay * r.vy < 0) { ax *= CFG.brakeBoost; ay *= CFG.brakeBoost }
            r.vx += ax; r.vy += ay
            r.z = gz
        }
    } else {
        r.vz -= CFG.grav
        r.z += r.vz
        const g = groundAt(gs, r.x, r.y)
        if (g != null && r.vz < 0 && r.z <= g + 0.02) {
            const drop = r.zFrom - g
            if (drop > BREAKDROP) { killMarble(gs, 'shatter', r); return }
            r.z = g; r.air = false; r.vz = 0
            if (gs.race.reversed && drop > 0) {
                const bv = trampVz(drop, g, CFG.grav)
                if (bv > 0) { r.air = true; r.zFrom = g; r.z = g; r.vz = bv }
            }
            gs.events.push({ type: 'land', drop, x: r.x, y: r.y, who: 'rival' })
        } else if (g == null && r.z <= -1.5) {
            killMarble(gs, 'void', r)
            return
        }
    }
    const braking = ax * r.vx + ay * r.vy < 0
    r.vx *= braking ? CFG.brakeFric : CFG.fric
    r.vy *= braking ? CFG.brakeFric : CFG.fric
    const sp = Math.hypot(r.vx, r.vy)
    if (sp > CFG.maxV) { r.vx *= CFG.maxV / sp; r.vy *= CFG.maxV / sp }
    const nx = r.x + r.vx, ny = r.y + r.vy
    // off the grid edge is the void
    if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) { killMarble(gs, 'void', r); return }
    r.x = nx; r.y = ny
    if (!r.air) {
        const g2 = groundAt(gs, r.x, r.y)
        if (g2 != null) r.z = g2
    }
}

// ---------------------------------------------------------------- clock ----
function updateClock(gs) {
    gs.timeT--
    const secs = Math.ceil(gs.timeT / 60)
    if (secs <= 10 && secs !== gs.secsWarned && secs > 0) { gs.secsWarned = secs; gs.events.push({ type: 'tickBeep', secs }) }
    if (gs.timeT <= 0) {
        if (gs.race.noPenalty) {
            gs.events.push({ type: 'practiceRestart' })
            loadRace(gs, gs.raceIdx, 0)
            gs.events.push({ type: 'raceStart', race: gs.raceIdx })
        } else {
            gs.lives = 0
            gs.phase = 'dying'; gs.phaseT = CFG.deathT
            gs.events.push({ type: 'timeUp' })
        }
    }
}

function checkGoal(gs) {
    const m = gs.m
    const g = gs.race.goal
    // the player's check runs first — the player wins ties
    if (!m.air && Math.hypot(m.x - (g.c + 0.5), m.y - (g.r + 0.5)) < CFG.goalR) {
        const secs = Math.max(0, Math.ceil(gs.timeT / 60))
        const pts = secs * 100 * (gs.raceIdx + 1)
        addScore(gs, pts)
        gs.clears++
        gs.phase = 'clear'
        gs.phaseT = CFG.clearT
        gs.events.push({ type: 'raceClear', race: gs.raceIdx, secs, pts })
    }
    // #9520 gap 6: the rival's goal — only while still in play (a same-tick
    // player clear wins). A rival win costs the player a life and reuses the
    // dying→respawn beat: the world freezes briefly, then both marbles re-seat
    // at the start. gs.deaths is the player's stat; it stays put.
    const r = gs.rival
    if (gs.phase === 'play' && r && !r.dead && !r.air &&
        Math.hypot(r.x - (g.c + 0.5), r.y - (g.r + 0.5)) < CFG.goalR) {
        gs.lives--
        gs.phase = 'dying'; gs.phaseT = CFG.deathT
        gs.events.push({ type: 'rivalWon', race: gs.raceIdx })
    }
}

// ---------------------------------------------------------------- step ----
export function step(gs, inp) {
    gs.tick++
    if (gs.end) return gs
    if (gs.phase === 'dying') {
        gs.phaseT--
        if (gs.phaseT <= 0) {
            if (gs.end) return gs
            if (gs.lives <= 0) { gs.end = 'over'; gs.events.push({ type: 'over' }); return gs }
            respawn(gs)
        }
        return gs
    }
    if (gs.phase === 'clear') {
        gs.phaseT--
        if (gs.phaseT <= 0) {
            if (gs.raceIdx + 1 >= RACES.length) {
                addScore(gs, WIN_BONUS)
                gs.end = 'win'
                gs.events.push({ type: 'win', pts: WIN_BONUS })
                return gs
            }
            const carry = Math.max(0, gs.timeT)
            loadRace(gs, gs.raceIdx + 1, carry)
            gs.events.push({ type: 'raceStart', race: gs.raceIdx, carry })
        }
        return gs
    }
    if (gs.knockT > 0) gs.knockT--
    updateClock(gs)
    if (gs.phase !== 'play') return gs
    updateMarble(gs, inp)
    if (gs.phase !== 'play') return gs
    // #9520 gap 6: the rival rides the same terrain pass, before the hazards
    // so they see its new position. A rival death never changes the phase, so
    // no phase re-check is needed between the two.
    if (gs.rival) updateRival(gs, inp.rival || {})
    updateSteelies(gs)
    updateHammers(gs)
    updateMunchers(gs)
    updateSlinkies(gs)
    updateWave(gs)
    if (gs.phase !== 'play') return gs
    checkGoal(gs)
    return gs
}

// ---------------------------------------------------------------- hash ----
export function stateHash(gs) {
    const m = gs.m
    return fnv([
        gs.tick, gs.raceIdx, gs.score, gs.lives, gs.phase, gs.end || '-',
        gs.timeT, gs.clears, gs.deaths,
        m.x.toFixed(3), m.y.toFixed(3), m.vx.toFixed(4), m.vy.toFixed(4), m.z.toFixed(2), m.vz.toFixed(3), m.air ? 'A' : 'R',
        // #9520 gap 6: the rival rides the hash only when seated — the pinned
        // solo hashes are untouched (gs.rival is null in every solo build).
        ...(gs.rival ? [
            gs.rival.x.toFixed(3), gs.rival.y.toFixed(3), gs.rival.vx.toFixed(4), gs.rival.vy.toFixed(4),
            gs.rival.z.toFixed(2), gs.rival.vz.toFixed(3), gs.rival.air ? 'A' : 'R',
            gs.rival.dead ? 'D' : 'L', gs.rival.invulnT | 0,
        ] : []),
        ...gs.steelies.map((s) => `${s.x.toFixed(2)},${s.y.toFixed(2)}`),
        ...gs.munchers.map((mo) => `${mo.c}${mo.r}${(gs.tick + mo.phase) % CFG.munchCycle}`),
        ...gs.slinkies.map((s) => `${s.c}${s.r}s${s.cool}`),
        ...gs.hammers.map((h) => `${h.c}${h.r}${(gs.tick + h.phase) % 400}`),
    ].join('|'))
}

export function clone(gs) {
    return JSON.parse(JSON.stringify(gs))
}
