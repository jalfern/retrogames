// smileywallcheck — THE SMILEY WALL (#7420, slice 1) audited in plain Node,
// no browser.
//
// The contract: sim.js is pure (deterministic ticks, all randomness from the
// seed, JSON-copyable state), so the maze laws, the one-shot gate, the robot
// stream, the Grin's linger trigger and the winnability proof are all
// provable offline against the SAME code the tab runs. Expectations are
// LITERAL numbers, not the sim's own constants — a check that imports the
// number it audits cannot see the number change. The attract autopilot IS the
// proof: a planner clear of maze 1 is the winnability law.

import {
    makeGame, step, stateHash, debugSpawn, cellOf, cellCenter,
    roomOf, isFloor, COLS, ROWS, W, H, FIXED_DT,
    SPAWN_CELL, EXIT_CELL, POINTS, GRIN_AT,
} from '../src/games/SmileyWall/sim.js'
import { plan } from '../src/games/SmileyWall/planner.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('smileywallcheck')

const NEUTRAL = {}
const run = (s, pad, n) => { for (let i = 0; i < n; i++) step(s, pad) }

// ---- literal constants (the rules, not the constants) -------------------
r.check('the frame is 640x480 at a fixed 60Hz step', W === 640 && H === 480 && FIXED_DT === 1000 / 60, `${W}x${H}`)
r.check('the maze is 24x16 cells', COLS === 24 && ROWS === 16, `${COLS}x${ROWS}`)
r.check('the Grin arrives after 8 seconds of lingering (480 ticks)', GRIN_AT === 480, `${GRIN_AT}`)
{
    const s = makeGame({ seed: 1 })
    r.check('a fresh run: 3 lives, maze 1, zero score, playing', s.lives === 3 && s.level === 1 && s.score === 0 && s.phase === 'play', JSON.stringify({ lives: s.lives, level: s.level, phase: s.phase }))
    // spawn room top-left, at the literal center of cell (2,2): 44+2*23+11.5
    r.check('you start at the literal center of the spawn cell', Math.abs(s.player.x - 101.5) < 0.01 && Math.abs(s.player.y - 117.5) < 0.01, `${s.player.x},${s.player.y}`)
    const [sc, sr] = cellOf(s.player.x, s.player.y)
    r.check('the spawn cell is a floor cell in room A', isFloor(s, sc, sr) && roomOf(sc, sr) === 0, `${sc},${sr} room ${roomOf(sc, sr)}`)
    r.check('the gate is at the literal exit cell (22,13)', EXIT_CELL[0] === 22 && EXIT_CELL[1] === 13 && isFloor(s, 22, 13))
}

// ---- geometry: the maze is connected -------------------------------------
{
    const s = makeGame({ seed: 1 })
    // BFS over floor cells from the spawn: the gate must be reachable, and the
    // maze must be a real maze (well over a hundred open cells)
    const dist = new Int16Array(COLS * ROWS).fill(-1)
    const q = [SPAWN_CELL[1] * COLS + SPAWN_CELL[0]]
    dist[q[0]] = 0
    let open = 0
    for (let head = 0; head < q.length; head++) {
        const idx = q[head]
        open++
        const c = idx % COLS, rr = (idx / COLS) | 0
        for (const [nc, nr] of [[c + 1, rr], [c - 1, rr], [c, rr + 1], [c, rr - 1]]) {
            if (!isFloor(s, nc, nr)) continue
            const ni = nr * COLS + nc
            if (dist[ni] !== -1) continue
            dist[ni] = dist[idx] + 1
            q.push(ni)
        }
    }
    r.check('the gate is reachable from the spawn', dist[EXIT_CELL[1] * COLS + EXIT_CELL[0]] > 0, `dist=${dist[EXIT_CELL[1] * COLS + EXIT_CELL[0]]}`)
    r.check('the maze has over a hundred open cells', open > 100, `${open}`)
}

// ---- determinism: seed + pads => the same run, hash for hash --------------
{
    const pads = (i) => ({ right: i % 47 < 22, left: i % 47 >= 26 && i % 47 < 34, up: i % 53 < 12, down: i % 53 >= 30 && i % 53 < 38, a: i % 23 < 3 })
    const a = makeGame({ seed: 7 })
    const b = makeGame({ seed: 7 })
    for (let i = 0; i < 400; i++) { step(a, pads(i)); step(b, pads(i)) }
    r.check('the same seed and pads hash the same run', stateHash(a) === stateHash(b), `${stateHash(a)} vs ${stateHash(b)}`)
    // snapshot/restore is JSON-safe: the rng state is a plain integer
    const snap = JSON.parse(JSON.stringify(a))
    for (let i = 0; i < 100; i++) { step(a, pads(400 + i)); step(snap, pads(400 + i)) }
    r.check('a JSON snapshot restores to the identical run', stateHash(a) === stateHash(snap), `${stateHash(a)} vs ${stateHash(snap)}`)
    // and a different seed is a different run
    const c = makeGame({ seed: 8 })
    for (let i = 0; i < 600; i++) step(c, NEUTRAL)
    const d = makeGame({ seed: 7 })
    for (let i = 0; i < 600; i++) step(d, NEUTRAL)
    r.check('a different seed is a different run', stateHash(c) !== stateHash(d))
}

// ---- the one-shot gate: the bolt must die before the next leaves ---------
{
    const s = makeGame({ seed: 1 })
    step(s, { a: true })
    r.check('the press leaves exactly one bolt', s.bullet !== null && s.events.some((e) => e.t === 'shot'))
    run(s, { a: true }, 5)
    r.check('holding fire cannot leave a second bolt', s.bullet !== null)
    // the sharper form: a held trigger must not RE-fire the live bolt — an
    // open gate resets the bolt to the muzzle every tick, and every reset is
    // another 'shot' event. One press, one shot, however long the hold.
    const shotCount = s.events.filter((e) => e.t === 'shot').length
    r.check('holding fire does not re-fire the live bolt', shotCount === 1, `shot events=${shotCount}`)
    // let the bolt die on a wall, then fire again
    let guard = 0
    while (s.bullet && guard++ < 200) step(s, NEUTRAL)
    r.check('the bolt eventually dies', s.bullet === null)
    step(s, { a: true })
    r.check('after it dies, the next bolt leaves', s.bullet !== null)
    // facing decides direction: fire right from the start, then face left
    // (five ticks — far enough to turn, close enough that the bolt still has
    // room to live) and fire again from a fresh run
    const s2 = makeGame({ seed: 1 })
    step(s2, { a: true })
    r.check('the bolt flies the way you face', s2.bullet && s2.bullet.vx > 0, s2.bullet ? `vx=${s2.bullet.vx}` : 'no bolt')
    const s3 = makeGame({ seed: 1 })
    run(s3, { left: true }, 5)
    step(s3, { a: true })
    r.check('and the way you turn to face', s3.bullet && s3.bullet.vx < 0, s3.bullet ? `vx=${s3.bullet.vx}` : 'no bolt')
}

// ---- walls are destructible: the shot opens the cell ----------------------
{
    const s = makeGame({ seed: 1 })
    // stand at cell (1,2) — floor — facing the border wall at cell (0,2)
    const c = cellCenter(1, 2)
    s.player.x = c.x; s.player.y = c.y; s.player.dir = [-1, 0]
    const v0 = s.wallVersion
    step(s, { a: true })
    let guard = 0
    while (s.grid[2 * COLS + 0] !== 0 && guard++ < 60) step(s, NEUTRAL)
    r.check('a bolt fired at a wall breaks it', s.grid[2 * COLS + 0] === 0, `cell still wall after ${guard}`)
    r.check('breaking a wall bumps the wall version (the art cache)', s.wallVersion > v0)
    r.check('the wallBreak event fires', s.events.some((e) => e.t === 'wallBreak'))
}

// ---- robots: the stream, the points, instant death ------------------------
{
    r.check('the point table is literal: 30 / 60 / 90', POINTS.walker === 30 && POINTS.chaser === 60 && POINTS.shooter === 90, JSON.stringify(POINTS))
    const s = makeGame({ seed: 1 })
    // a chaser on your row walks the gradient AT you — the bolt meets it first
    debugSpawn(s, 'chaser', 4, 2)
    s.player.dir = [1, 0]
    step(s, { a: true })
    let guard = 0
    while (s.robots.length && guard++ < 60) step(s, NEUTRAL)
    r.check('a bolt kills a robot', s.robots.length === 0, `${s.robots.length} left after ${guard}`)
    r.check('the kill pays the literal chaser price', s.score === 60, `score=${s.score}`)
    r.check('the robotDie event fires', s.events.some((e) => e.t === 'robotDie' && e.type === 'chaser'))
    // instant death: a robot on top of you ends the life, one hit only
    const s2 = makeGame({ seed: 1 })
    debugSpawn(s2, 'chaser', 2, 2)
    step(s2, NEUTRAL)
    r.check('contact is instant death — one hit, one life', s2.phase === 'dying' && s2.lives === 2, `phase=${s2.phase} lives=${s2.lives}`)
    r.check('the death event names the killer', s2.events.some((e) => e.t === 'death' && e.by === 'robot'))
    run(s2, NEUTRAL, 71)
    r.check('after the death pause you respawn at the start, graced', s2.phase === 'play' && Math.abs(s2.player.x - 101.5) < 0.01 && s2.spawnGrace > 0, `phase=${s2.phase} grace=${s2.spawnGrace}`)
}

// ---- the Grin: the linger trigger, the wall pass, the immunity -----------
{
    const s = makeGame({ seed: 1 })
    step(s, NEUTRAL) // first tick arms the room tracker (lingerRoom = 0)
    r.check('lingering in room A is tracked', s.lingerRoom === 0 && s.linger === 0, `room=${s.lingerRoom} linger=${s.linger}`)
    s.linger = 479
    step(s, NEUTRAL)
    r.check('480 ticks in one room summons the Grin', s.grin !== null, `linger=${s.linger}`)
    r.check('the summon announces itself (the alarm + the smiley speaks)', s.events.some((e) => e.t === 'grinSpawn') && s.events.filter((e) => e.t === 'voice').length >= 2)
    // moving to another room resets the timer (fresh game)
    const s2 = makeGame({ seed: 1 })
    step(s2, NEUTRAL)
    const b = cellCenter(10, 2) // room B
    s2.player.x = b.x; s2.player.y = b.y
    step(s2, NEUTRAL)
    r.check('a room change resets the linger timer', s2.lingerRoom === 1 && s2.linger === 0, `room=${s2.lingerRoom} linger=${s2.linger}`)
    // the Grin walks through walls: over 400 ticks his path must cross a wall cell
    let crossed = 0
    for (let i = 0; i < 400; i++) {
        step(s, NEUTRAL)
        if (!s.grin) break
        const [oc, or_] = cellOf(s.grin.x, s.grin.y)
        if (oc >= 0 && or_ >= 0 && oc < COLS && or_ < ROWS && s.grid[or_ * COLS + oc] === 1) crossed++
    }
    r.check('the Grin passes through walls', crossed > 0, `${crossed} ticks inside wall cells`)
    // the Grin is unkillable: a bolt fired straight at him passes through
    const s3 = makeGame({ seed: 1 })
    s3.grin = { x: s3.player.x + 60, y: s3.player.y, vx: 0, vy: 0, spd: 2 }
    s3.player.dir = [1, 0]
    step(s3, { a: true })
    run(s3, NEUTRAL, 12)
    r.check('a bolt cannot kill the Grin — he passes through it', s3.grin !== null)
    // ...and his touch is death
    const s4 = makeGame({ seed: 1 })
    s4.grin = { x: s4.player.x + 10, y: s4.player.y, vx: 0, vy: 0, spd: 2 }
    step(s4, NEUTRAL)
    r.check("the Grin's touch kills", s4.phase === 'dying' && s4.events.some((e) => e.t === 'death' && e.by === 'grin'), `phase=${s4.phase}`)
}

// ---- the approach law: the pursuer speeds up when you stall ---------------
{
    const s = makeGame({ seed: 5 })
    step(s, NEUTRAL) // arm the room tracker
    s.linger = 479
    step(s, NEUTRAL) // the Grin arrives from a long stall
    r.check('the stalled summon starts at the base pace', s.grin !== null && s.grin.spd === 2, s.grin ? `spd=${s.grin.spd}` : 'no Grin')
    // stand still: the speed must climb to the cap (the literal: 3.0)
    run(s, NEUTRAL, 100)
    r.check('the Grin speeds up when you stall', s.grin !== null && s.grin.spd === 3, s.grin ? `spd=${s.grin.spd}` : 'no Grin')
    // move: it must settle back to the base pace (the literal: 2.0)
    run(s, { up: true }, 10)
    r.check('and settles back when you move', s.grin !== null && s.grin.spd === 2, s.grin ? `spd=${s.grin.spd}` : 'no Grin')
}

// ---- shooters fire down an open row; their bolts kill ---------------------
{
    const s = makeGame({ seed: 1 })
    debugSpawn(s, 'shooter', 6, 2)
    s.robots[0].fireCd = 1
    run(s, NEUTRAL, 3)
    r.check('a shooter fires down an open row', s.ebullets.length >= 1 && s.events.some((e) => e.t === 'eshot'), `ebullets=${s.ebullets.length}`)
    r.check('the bolt flies at you', s.ebullets.length > 0 && s.ebullets[0].vx < 0, s.ebullets[0] ? `vx=${s.ebullets[0].vx}` : 'none')
    // a bolt on top of you is death
    const s2 = makeGame({ seed: 1 })
    s2.ebullets.push({ x: s2.player.x + 18, y: s2.player.y, vx: -4, vy: 0 })
    run(s2, NEUTRAL, 6)
    r.check('an enemy bolt is instant death', s2.phase === 'dying' && s2.events.some((e) => e.t === 'death' && e.by === 'bolt'), `phase=${s2.phase}`)
}

// ---- the gate: clear the maze, the next one is harder ---------------------
{
    const s = makeGame({ seed: 1 })
    const g = cellCenter(EXIT_CELL[0], EXIT_CELL[1])
    s.player.x = g.x; s.player.y = g.y
    step(s, NEUTRAL)
    r.check('reaching the gate clears the maze (+250)', s.phase === 'clearing' && s.score === 250 && s.stats.mazes === 1, `phase=${s.phase} score=${s.score}`)
    run(s, NEUTRAL, 91)
    r.check('the next maze: level 2, fresh start, graced', s.level === 2 && s.phase === 'play' && Math.abs(s.player.x - 101.5) < 0.01 && s.spawnGrace > 0, `level=${s.level} phase=${s.phase}`)
    // game over: one life left, one death
    const s2 = makeGame({ seed: 1 })
    s2.lives = 1
    debugSpawn(s2, 'chaser', 2, 2)
    step(s2, NEUTRAL)
    run(s2, NEUTRAL, 71)
    r.check('the last life ends the run', s2.phase === 'over' && s2.events.some((e) => e.t === 'gameOver'), `phase=${s2.phase}`)
    const t0 = s2.tick
    run(s2, NEUTRAL, 10)
    r.check('a finished run is frozen', s2.tick === t0)
}

// ---- the stream obeys its cadence and its safety --------------------------
{
    let maxRobots = 0
    let spawnViolations = 0
    let spawns = 0
    for (const seed of [1, 2, 3]) {
        const s = makeGame({ seed })
        for (let i = 0; i < 2000; i++) {
            step(s, NEUTRAL)
            maxRobots = Math.max(maxRobots, s.robots.length)
            for (const e of s.events) {
                if (e.t === 'spawn') {
                    spawns++
                    const [pc, pr] = cellOf(s.player.x, s.player.y)
                    const [sc, sr] = cellOf(e.x, e.y)
                    if (Math.abs(sc - pc) + Math.abs(sr - pr) < 5) spawnViolations++
                }
            }
            s.events.length = 0
        }
    }
    r.check('the maze-1 stream never exceeds four robots', maxRobots <= 4, `max=${maxRobots}`)
    r.check('robots never spawn on top of you (>=5 cells)', spawnViolations === 0, `${spawnViolations}/${spawns} violations`)
    r.check('the stream actually runs', spawns >= 6, `${spawns} spawns in 6000 ticks`)
}

// ---- the paint boots (Node has no Path2D — the stub proves the code runs) --
{
    globalThis.Path2D = class { moveTo() {} lineTo() {} arc() {} closePath() {} }
    const art = await import('../src/games/SmileyWall/art.js')
    const ctx = new Proxy({}, {
        get: (t, k) => (k === 'canvas' ? {} : () => {}),
        set: () => true,
    })
    const s = makeGame({ seed: 1 })
    debugSpawn(s, 'walker', 4, 2)
    debugSpawn(s, 'chaser', 6, 2)
    debugSpawn(s, 'shooter', 8, 2)
    s.grin = { x: 300, y: 200, vx: 2, vy: 1 }
    art.paintWorld(ctx, s, 100)
    art.paintHud(ctx, s, 1234)
    r.check('the world and the HUD paint without throwing', true)
}

// ---- the contract drive survives: 900 ticks of chaotic input, no throw ----
{
    const pads = (i) => ({ right: i % 47 < 22, left: i % 47 >= 26 && i % 47 < 34, up: i % 53 < 12, down: i % 53 >= 30 && i % 53 < 38, a: i % 23 < 3 })
    const s = makeGame({ seed: 42 })
    let threw = null
    try {
        for (let i = 0; i < 900; i++) step(s, pads(i))
    } catch (e) { threw = e }
    r.check('the contract-style drive never throws', threw === null, threw ? String(threw) : '')
    r.check('the soaked state stays JSON-plain', typeof stateHash(s) === 'number' && JSON.parse(JSON.stringify(s)) !== null)
    r.check('chaos is survivable — lives never go negative', s.lives >= 0, `lives=${s.lives} phase=${s.phase}`)
}

// ---- winnability: the autopilot IS the proof ------------------------------
{
    let cleared = 0
    let best = 0
    for (const seed of [1, 2, 3, 4, 5, 6]) {
        const s = makeGame({ seed })
        for (let i = 0; i < 5400 && s.phase !== 'over'; i++) step(s, plan(s))
        if (s.stats.mazes >= 1) cleared++
        best = Math.max(best, s.score)
    }
    r.check('the planner clears maze 1 (winnability)', cleared >= 1, `${cleared}/6 seeds cleared, best score ${best}`)
    // the attract demo is deterministic: seed 1 flies the same run twice
    const a = makeGame({ seed: 1 })
    const b = makeGame({ seed: 1 })
    for (let i = 0; i < 1200; i++) { step(a, plan(a)); step(b, plan(b)) }
    r.check('the attract demo is a deterministic proof run', stateHash(a) === stateHash(b), `${stateHash(a)} vs ${stateHash(b)}`)
}

// ---- mutants: prove the checks can fail ----------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/smileywallcheck.mjs'
    const MUTANTS = [
        ['the one-shot gate opens', 'src/games/SmileyWall/sim.js', 'if (pad.a && !s.bullet) {', 'if (pad.a) {'],
        ['walls stop breaking', 'src/games/SmileyWall/sim.js', 's.grid[br * COLS + bc] = FLOOR\n                s.wallVersion++', 's.grid[br * COLS + bc] = WALL\n                s.wallVersion++'],
        ['lingering never summons the Grin', 'src/games/SmileyWall/sim.js', 'if (s.linger >= GRIN_AT) {', 'if (s.linger >= GRIN_AT * 100) {'],
        ['robot contact stops killing', 'src/games/SmileyWall/sim.js', 'if ((rp.x - p.x) ** 2 + (rp.y - p.y) ** 2 < ROBOT_KILL_D * ROBOT_KILL_D) {', 'if ((rp.x - p.x) ** 2 + (rp.y - p.y) ** 2 < 0) {'],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { r.check(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [CHILD], { encoding: 'utf8' })
        if (res.status !== 0) { died++; r.check(`mutant dies: ${name}`, true) }
        else r.check(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    r.check(`all ${MUTANTS.length} mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

r.exit()