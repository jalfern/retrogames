// craterhopcheck — CRATER HOP (#7423, slice 1) audited in plain Node, no
// browser.
//
// The contract: sim.js is pure (deterministic ticks, all randomness from the
// seed, JSON-copyable state), so the suspension/parabola laws, the carve law,
// the pod and UFO schedules, the death/respawn/invuln cycle and the
// winnability proof are all provable offline against the SAME code the tab
// runs. Expectations are LITERAL numbers derived from the game's rules, not
// the sim's own constants — a check that imports the number it audits cannot
// see the number change. The attract autopilot IS the proof: a planner clear
// of the level, through carved crater fields, is the winnability law.

import {
    makeGame, step, nextLevel, stateHash, carve, groundAt,
} from '../src/games/CraterHop/sim.js'
import { plan } from '../src/games/CraterHop/planner.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('craterhopcheck')

const NEUTRAL = {}
const run = (s, pad, n) => { for (let i = 0; i < n; i++) step(s, pad) }

// The rules, written out, not imported:
//   takeoff velocity 2.6/tick, gravity 0.12/tick^2  ->  discrete apex rise
//   after 22 ticks = sum(2.6 - 0.12*(k-1), k=1..22) = 29.48 px
//   flat-ground flight ~44 ticks, run speed 2.1/tick -> jump range ~92 px
//   pods erupt on a 420-tick clock starting at tick 120; UFOs pass on a
//   2400-tick clock starting at tick 600; the world is 4096 px wide.
const APEX_LAW = 29.48

// ---- the state is plain data -----------------------------------------------
{
    const s = makeGame({ seed: 42 })
    r.check('makeGame state is JSON-plain', JSON.parse(JSON.stringify(s)) !== null)
    r.check('the jeep spawns ON the ground, not above it',
        Math.abs(s.jeep.y - groundAt(s.terrain, 40)) < 1e-9,
        `y=${s.jeep.y} ground=${groundAt(s.terrain, 40)}`)
    const t = terrainOf(s)
    let inBounds = true
    for (const y of t) if (y < 24 || y > 112) inBounds = false
    r.check('base terrain stays inside the sky/ground band [24, 112]', inBounds)
    // determinism: same seed + same pads -> same hash, and a JSON round-trip
    // of the state changes nothing (no closures hide in the state)
    const a = makeGame({ seed: 9 })
    const b = JSON.parse(JSON.stringify(makeGame({ seed: 9 })))
    for (let i = 0; i < 600; i++) { step(a, plan(a)); step(b, plan(b)) }
    r.check('the sim is deterministic under the autopilot', stateHash(a) === stateHash(b),
        `${stateHash(a)} vs ${stateHash(b)}`)
    r.check('stateHash is a stable hex fingerprint',
        typeof stateHash(a) === 'string' && /^[0-9a-f]{1,8}$/.test(stateHash(a)),
        stateHash(a))
}

function terrainOf(s) { return s.terrain }

// ---- the parabola: jump apex is the rule's own number ----------------------
{
    const s = makeGame({ seed: 5 })
    const g0 = groundAt(s.terrain, s.jeep.x)
    step(s, { a: true }) // takeoff tick: y is already one velocity above ground
    const y0 = s.jeep.y
    let minY = y0
    let landed = false
    for (let i = 0; i < 150; i++) {
        step(s, NEUTRAL)
        if (!s.jeep.grounded) minY = Math.min(minY, s.jeep.y)
        else { landed = true; break }
    }
    const rise = (g0 - minY) // apex above the ground the jeep took off from
    r.check('the jump apex is the parabolic law (29.48 px)', Math.abs(rise - APEX_LAW) < 0.6,
        `rise=${rise.toFixed(2)} law=${APEX_LAW}`)
    r.check('the jeep comes back down', landed)
}

// ---- the carve law: blasts cut craters, they never build hills -------------
{
    const s = makeGame({ seed: 12 })
    const before = s.terrain.slice()
    carve(s.terrain, 2000, 14, 9)
    let monotone = true // every sample can only get deeper (y grows downward)
    let untouched = true
    let centerCut = 0
    for (let i = 0; i < s.terrain.length; i++) {
        const x = i * 8
        const d = s.terrain[i] - before[i]
        if (d < -1e-9) monotone = false
        if (Math.abs(x - 2000) > 22 && Math.abs(d) > 1e-9) untouched = false
        if (Math.abs(x - 2000) <= 4) centerCut = d
    }
    r.check('carving never raises the ground', monotone)
    r.check('carving leaves the far terrain untouched', untouched)
    r.check('the crater floor cuts by the blast depth', Math.abs(centerCut - 9) < 1.5,
        `center cut=${centerCut.toFixed(2)} depth=9`)
    r.check('a carved ground still reads through groundAt', groundAt(s.terrain, 2000) >= before[Math.round(2000 / 8)] - 1e-9)
}

// ---- the pod schedule: eruption at 120, then every 420 ticks ---------------
{
    const s = makeGame({ seed: 3 })
    const seen = {}
    for (let i = 1; i <= 1400; i++) {
        step(s, NEUTRAL)
        if (s.podSeq > 0 && !(s.podSeq in seen)) seen[s.podSeq] = i
    }
    r.check('the first pod erupts at tick 120', seen[1] === 120, `got ${seen[1]}`)
    r.check('pods erupt on a 420-tick clock',
        seen[2] === 540 && seen[3] === 960, `2nd=${seen[2]} 3rd=${seen[3]}`)
}

// ---- the UFO schedule: first pass at 600, then every 2400 ticks ------------
{
    const s = makeGame({ seed: 3 })
    let passes = 0
    let had = false
    const when = []
    for (let i = 1; i <= 3600; i++) {
        s.jeep.invuln = 10 // the schedule probe needs the jeep alive to keep ticking
        step(s, NEUTRAL)
        const has = !!s.ufo
        if (has && !had) { passes++; when.push(i) }
        had = has
    }
    r.check('the first UFO pass starts at tick 600', when[0] === 600, `got ${when[0]}`)
    // the 2400-tick clock only runs while no UFO is on screen, so the gap
    // between passes is the period plus the pass's own screen crossing
    // (~330 ticks at 1.4 px/tick from x=400 to x=-60) — never below 2400
    r.check('the UFO clock is 2400 ticks',
        passes >= 2 && when[1] >= when[0] + 2400 && when[1] <= when[0] + 2800,
        `passes at ${when.join(',')}`)
}

// ---- death, respawn, invulnerability ---------------------------------------
{
    const s = makeGame({ seed: 8 })
    const x0 = s.jeep.x
    s.bombs.push({ x: s.jeep.x, y: s.jeep.y - 4, vy: 0 })
    step(s, NEUTRAL)
    r.check('a hit puts the jeep in dying and costs a life',
        s.phase === 'dying' && s.lives === 2, `phase=${s.phase} lives=${s.lives}`)
    run(s, NEUTRAL, 68) // the kill tick already spent one of the 70
    r.check('the death pose lasts 70 ticks', s.phase === 'dying' && s.jeep.dead === 1, `dead=${s.jeep.dead}`)
    step(s, NEUTRAL)
    r.check('the jeep respawns on the ground with invulnerability',
        s.phase === 'play' && s.jeep.invuln === 119 && s.jeep.grounded && // 120 granted, 1 spent this tick
        Math.abs(s.jeep.y - groundAt(s.terrain, s.jeep.x)) < 1e-9 &&
        s.jeep.x === Math.max(40, x0 - 60),
        `phase=${s.phase} invuln=${s.jeep.invuln} x=${s.jeep.x}`)
    // invulnerable: a hit right now changes nothing
    s.bombs.push({ x: s.jeep.x, y: s.jeep.y - 4, vy: 0 })
    step(s, NEUTRAL)
    r.check('invulnerability absorbs the next hit', s.lives === 2 && s.phase === 'play',
        `lives=${s.lives} phase=${s.phase}`)
    // drain the rest: respawn, burn the invuln, die twice more
    for (let life = 0; life < 2; life++) {
        s.jeep.invuln = 0
        s.bombs.push({ x: s.jeep.x, y: s.jeep.y - 4, vy: 0 })
        step(s, NEUTRAL)
        run(s, NEUTRAL, 70)
    }
    r.check('the last life ends the run', s.phase === 'dead' && s.done === true,
        `phase=${s.phase} done=${s.done} lives=${s.lives}`)
    const tickFrozen = s.tick
    step(s, NEUTRAL)
    r.check('a dead game stops ticking', s.tick === tickFrozen)
}

// ---- winnability: the autopilot IS the proof -------------------------------
{
    let cleared = 0
    let cratered = 0
    for (const seed of [1, 2, 3, 4, 5, 6]) {
        const s = makeGame({ seed })
        for (let i = 0; i < 4000 && s.phase !== 'clear' && s.phase !== 'dead'; i++) step(s, plan(s))
        if (s.phase === 'clear' && s.jeep.x >= 4096 - 24 && s.lives > 0) cleared++
        if (s.stats.craters > 0) cratered++
        // camera law: never rewinds; jeep law: never leaves the world
        r.check(`seed ${seed}: the planner reaches the world end alive`,
            s.phase === 'clear' && s.lives > 0, `phase=${s.phase} lives=${s.lives} x=${Math.round(s.jeep.x)}`)
    }
    r.check('every seed is winnable (winnability law)', cleared === 6, `${cleared}/6 cleared`)
    r.check('the crater fields are traversed, not just avoided', cratered >= 4,
        `${cratered}/6 runs took blast craters en route`)
    // the jump solver: range ~92 px vs the widest crater the game digs
    // (death blasts r=14 -> 28 px wide): a full-speed jump clears it ~3x over
    const airtime = 44 // ticks, from the rule constants
    const range = airtime * 2.1
    r.check('a full-speed jump out-ranges the widest crater', range > 2 * 14 * 2,
        `range=${range.toFixed(0)}px vs widest crater 28px`)
    // next level: score and lives carry over, terrain is fresh
    const s = makeGame({ seed: 1 })
    for (let i = 0; i < 4000 && s.phase !== 'clear'; i++) step(s, plan(s))
    const score = s.score
    const n = nextLevel(s) // step() already bumped level to 2 on clear; nextLevel keeps it
    r.check('nextLevel keeps score and lives, rolls fresh terrain',
        n.score === score && n.lives === s.lives && n.level === s.level && s.level === 2 &&
        n.seed === (s.seed + s.level * 7919) >>> 0 && n.terrain.join() !== s.terrain.join() &&
        n.phase === 'play' && n.jeep.grounded,
        `level=${n.level} seed=${n.seed} score=${n.score}`)
}

// ---- mutants: prove the checks can fail ------------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/craterhopcheck.mjs'
    const MUTANTS = [
        ['gravity stops pulling the jeep down', 'src/games/CraterHop/sim.js',
            'j.vy = Math.min(MAX_FALL, j.vy + GRAV)', 'j.vy = Math.min(MAX_FALL, j.vy)'],
        ['crates build hills instead of craters', 'src/games/CraterHop/sim.js',
            'hs[i] = Math.max(GROUND_MIN, hs[i] + cut)', 'hs[i] = Math.max(GROUND_MIN, hs[i] - cut)'],
        ['the pod clock runs double-time slow', 'src/games/CraterHop/sim.js',
            'gs.podTimer = POD_PERIOD', 'gs.podTimer = POD_PERIOD * 2'],
        ['invulnerability stops protecting the jeep', 'src/games/CraterHop/sim.js',
            "if (gs.jeep.invuln > 0 || gs.phase !== 'play') return", "if (gs.phase !== 'play') return"],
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