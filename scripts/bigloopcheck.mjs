// bigloopcheck — THE BIG LOOP (#7421, slice 1: RING ONE "THE RUSH") audited in
// plain Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, the layout salts from the
// seed, every attack a pure function of tick + position, no DOM), so the rail
// laws, the loop turn, the ring economy, the damage/respawn law and the
// winnability proof are all provable offline against the SAME code the tab
// runs. Expectations are LITERAL numbers or first-principles derivations — a
// check that imports the number it audits cannot see the number change. The
// planner is the proof of winnability: it flies the whole game headless, three
// seeds, and must take every ring and kill THE LONG three times. Enemy fire is
// committed straight lines, so a bullet's velocity is watched tick after tick:
// it may never change, and the boss's radial burst must sit on its unit circle.

import {
    makeRun, tickBigLoop, stateHash, zoneEvents, rollAt, loopYAt,
    bossHead, bossSegment, ZONES, STEER,
    VIEW_W, VIEW_H, X_LIMIT, Y_MIN, Y_MAX, FLY_SPEED, FIRE_EVERY, MAX_BULLETS, INVULN_TICKS,
} from '../src/games/BigLoop/sim.js'
import { plan } from '../src/games/BigLoop/planner.js'
import { MESSAGES, PRESS } from '../src/games/BigLoop/attract.js'
import * as SFX from '../src/games/BigLoop/sounds.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('bigloopcheck')

// ---- literal constants (the rules, not the constants) ---------------------
r.check('the frame is 320x224', VIEW_W === 320 && VIEW_H === 224, `${VIEW_W}x${VIEW_H}`)
r.check('steering is ax 11, ay 8, damp 0.82', STEER.ax === 11 && STEER.ay === 8 && STEER.damp === 0.82, JSON.stringify(STEER))
r.check('base flight is 16 u/s, fire every 8 ticks, 14 shots in the air', FLY_SPEED === 16 && FIRE_EVERY === 8 && MAX_BULLETS === 14, `${FLY_SPEED}/${FIRE_EVERY}/${MAX_BULLETS}`)
r.check('respawn invulnerability is 96 ticks', INVULN_TICKS === 96, String(INVULN_TICKS))
r.check('the strafe field is x±12, y 1.2..9', X_LIMIT === 12 && Y_MIN === 1.2 && Y_MAX === 9, `${X_LIMIT} ${Y_MIN}..${Y_MAX}`)

// ---- the zone table: three rings, one serpent each -------------------------
{
    const names = ZONES.map((z) => z.name).join(',')
    r.check('there are three rings, named RING ONE/TWO/THREE', ZONES.length === 3 && names === 'RING ONE,RING TWO,RING THREE', names)
    r.check('rings run 2400/2800/3200 at speeds 16/18/20',
        ZONES.map((z) => z.len).join() === '2400,2800,3200' && ZONES.map((z) => z.speed).join() === '16,18,20',
        ZONES.map((z) => `${z.len}@${z.speed}`).join(' '))
    r.check('every ring ends with THE LONG', ZONES.every((z) => z.boss === 'THE LONG'), ZONES.map((z) => z.boss).join())
    r.check('loop spans: 1 in ring one, 2 in ring two, 3 in ring three',
        ZONES[0].loops.length === 1 && ZONES[1].loops.length === 2 && ZONES[2].loops.length === 3,
        ZONES.map((z) => z.loops.length).join('/'))
}

// ---- the loop beats are real turns, not detours ----------------------------
{
    // First principles: a span of L units at speed v takes L/v seconds; the
    // apex ease bleeds at most 30% of speed, so the beat cannot exceed
    // L/(0.7v) with slack. Every span must land in that band — a "loop" that
    // takes 10s is a detour, not a beat.
    let allIn = true
    const out = []
    for (const z of ZONES) {
        for (const [, span] of z.loops) {
            const base = span / z.speed
            const cap = span / (0.7 * z.speed) * 1.08
            if (base < 1.8 || cap > 3.6) { allIn = false; out.push(`${z.name}:${span}`) }
        }
    }
    r.check('every loop span is a 2–3 second beat', allIn, out.join(' ') || 'all in band')
}
{
    // The roll profile: a FULL turn, eased at the apex, zero at both ends.
    r.check('roll is 0 at entry and 2π at exit', Math.abs(rollAt(0)) < 1e-12 && Math.abs(rollAt(1) - Math.PI * 2) < 1e-12, `${rollAt(0)} ${rollAt(1)}`)
    r.check('the apex hangs at π (halfway round)', Math.abs(rollAt(0.5) - Math.PI) < 1e-12, String(rollAt(0.5)))
    let mono = true
    let prev = -1
    for (let i = 0; i <= 200; i++) {
        const v = rollAt(i / 200)
        if (v <= prev) mono = false
        prev = v
    }
    r.check('the roll turns monotonically — no back-spin', mono)
    r.check('the loop lifts the camera 0 → 2 → 0', loopYAt(0) === 0 && Math.abs(loopYAt(0.5) - 2) < 1e-12 && loopYAt(1) === 0, `${loopYAt(0)} ${loopYAt(0.5)} ${loopYAt(1)}`)
}

// ---- the steering law: a full-field sweep in half a second ------------------
{
    // Derived from the PINNED constants (11, 0.82), not from the import:
    // steady state v∞ = ax/60/(1-damp) = 11/(60*0.18) ≈ 1.0185 u/tick.
    const vInf = 11 / (60 * (1 - 0.82))
    r.check('lateral steady state is ~1.02 u/tick', Math.abs(vInf - 1.0185) < 0.001, vInf.toFixed(4))
    // Simulate the REAL dynamics from rest at x=-12: how long to cross?
    let x = -X_LIMIT, v = 0, ticks = 0
    while (x < X_LIMIT && ticks < 200) {
        v = v * STEER.damp + STEER.ax / 60
        x += v
        ticks++
    }
    r.check('a full-field sweep (24 units) takes under 35 ticks', x >= X_LIMIT && ticks <= 35, `${ticks} ticks`)
}

// ---- winnability: the planner takes the whole game, three seeds -------------
function flyWholeGame(seed) {
    const st = makeRun(0, seed)
    st.phase = 'rail'
    let maxRoll = 0, bossFights = 0, bossKills = 0, prevPhase = 'rail'
    const bulletV = new Map()
    let radialSeen = 0, radialOK = true, straightViolations = 0
    for (let i = 0; i < 60 * 900; i++) {
        tickBigLoop(st, plan(st))
        if (st.roll > maxRoll) maxRoll = st.roll
        if (st.phase === 'boss' && prevPhase !== 'boss') bossFights++
        if (prevPhase === 'boss' && st.phase !== 'boss' && st.boss && st.boss.hp <= 0) bossKills++
        for (const eb of st.ebullets) {
            const seen = bulletV.get(eb)
            if (!seen) bulletV.set(eb, { vx: eb.vx, vy: eb.vy })
            else if (seen.vx !== eb.vx || seen.vy !== eb.vy) straightViolations++
            if (eb.radial) {
                radialSeen++
                const u = (eb.vx / 0.22) ** 2 + (eb.vy / 0.16) ** 2
                if (Math.abs(u - 1) > 1e-9) radialOK = false
            }
        }
        prevPhase = st.phase
        if (st.phase === 'won' || st.phase === 'gameover') break
    }
    return { st, maxRoll, bossFights, bossKills, radialSeen, radialOK, straightViolations }
}

let radialTotal = 0, radialAllOK = true, straightTotal = 0
for (const seed of [0, 7, 9]) {
    const f = flyWholeGame(seed)
    r.check(`seed ${seed}: the planner wins the whole game`, f.st.phase === 'won', `${f.st.phase} t=${f.st.t} lives=${f.st.lives} score=${f.st.score}`)
    r.check(`seed ${seed}: every loop is turned a FULL 2π`, f.maxRoll > 6.28 && f.maxRoll <= Math.PI * 2 + 1e-9, f.maxRoll.toFixed(4))
    r.check(`seed ${seed}: THE LONG is fought exactly 3 times and dies 3 times`, f.bossFights === 3 && f.bossKills === 3, `fights=${f.bossFights} kills=${f.bossKills}`)
    r.check(`seed ${seed}: the rider survives (lives > 0 at the win)`, f.st.lives > 0, `lives=${f.st.lives}`)
    radialTotal += f.radialSeen
    radialAllOK = radialAllOK && f.radialOK
    straightTotal += f.straightViolations
}
r.check('the boss radial burst fires and sits on its unit circle', radialTotal > 0 && radialAllOK, `${radialTotal} radial bullets`)
r.check('enemy fire is committed straight lines — no velocity ever changes', straightTotal === 0, `${straightTotal} violations`)

// ---- determinism: same seed, same world, hash for hash ----------------------
{
    const runTo = (seed, until) => {
        const st = makeRun(0, seed)
        st.phase = 'rail'
        for (let i = 0; i < until; i++) {
            tickBigLoop(st, plan(st))
            if (st.phase === 'won' || st.phase === 'gameover') break
        }
        return stateHash(st)
    }
    r.check('seed 7 hashes identically at tick 5000 across runs', runTo(7, 5000) === runTo(7, 5000))
    r.check('seed 7 hashes identically at the end across runs', runTo(7, 60 * 900) === runTo(7, 60 * 900))
}

// ---- the layout salts from the seed; the attacks never do --------------------
{
    const a = JSON.stringify(zoneEvents(0, 0))
    const b = JSON.stringify(zoneEvents(0, 9))
    const c = JSON.stringify(zoneEvents(0, 7))
    r.check('a different seed flies a different rail', a !== b && a !== c)
    r.check('the same seed flies the same rail twice', a === JSON.stringify(zoneEvents(0, 0)))
    r.check('stateHash carries the seed', stateHash(makeRun(0, 1)) !== stateHash(makeRun(0, 2)))
    // The seed (and score, lives, global tick) survive the zone hop.
    const st = makeRun(0, 42)
    Object.assign(st, { phase: 'clear', clearT: 1, score: 1234, lives: 2, t: 777 })
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check('the zone hop keeps seed, score, lives and the global tick',
        st.seed === 42 && st.score === 1234 && st.lives === 2 && st.t > 700 && st.zoneIdx === 1 && st.phase === 'rail',
        `seed=${st.seed} score=${st.score} lives=${st.lives} t=${st.t} zone=${st.zoneIdx}`)
}
{
    // Purity by source scan: no wall-clock, no wall-random anywhere in the sim
    // or the brain — every attack is a function of (tick, position).
    const simSrc = readFileSync(new URL('../src/games/BigLoop/sim.js', import.meta.url), 'utf8')
    const planSrc = readFileSync(new URL('../src/games/BigLoop/planner.js', import.meta.url), 'utf8')
    r.check('sim.js and planner.js contain no Math.random / Date.now / performance.now',
        !/Math\.random|Date\.now|performance\.now/.test(simSrc) && !/Math\.random|Date\.now|performance\.now/.test(planSrc))
}

// ---- the serpent is a pure function of its own tick --------------------------
{
    const st = makeRun(0, 0)
    st.phase = 'boss'
    // The head's x/y ARE the Lissajous at its own tick (set by tickBigLoop);
    // plant them so segment 0 — the same formula at the same tick — can be
    // compared against a settled head.
    const B = { hp: 30, max: 60, t: 50, x: Math.sin(50 * 0.021) * 7, y: 4 + Math.sin(50 * 0.033 + 1.3) * 2.5 }
    st.boss = B
    const h1 = bossHead(st)
    const h2 = bossHead(st)
    r.check('the head is pure: same tick, same place', h1.x === h2.x && h1.y === h2.y && h1.z === h2.z)
    r.check('the head breathes between z 26 and 42', h1.z >= 26 && h1.z <= 42, String(h1.z.toFixed(2)))
    const s0 = bossSegment(st, 0)
    r.check('segment 0 IS the head', Math.abs(s0.x - h1.x) < 1e-12 && Math.abs(s0.y - h1.y) < 1e-12 && Math.abs(s0.z - h1.z) < 1e-12)
    const s1 = bossSegment(st, 1)
    r.check('the body always trails the head in depth', s1.z > h1.z, `seg=${s1.z.toFixed(1)} head=${h1.z.toFixed(1)}`)
    r.check('a young serpent has no tail yet', bossSegment({ boss: { t: 3 } }, 5) === null)
}

// ---- the damage law: a static rider dies; respawn is clean --------------------
{
    // Seed 0's first event is a spur (hash01(0) = 0 → r < 0.42) at d=160,
    // x0=-9.6: it homes and fires committed aimed shots. A rider who neither
    // weaves nor fires MUST die — that is what makes the weave the dodge.
    const st = makeRun(0, 0)
    st.phase = 'rail'
    let hitTick = -1
    for (let i = 0; i < 600; i++) {
        tickBigLoop(st, { x: 0, y: 0, shoot: false })
        if (st.lives === 2) { hitTick = i; break }
    }
    r.check('a static rider is killed by committed fire within 600 ticks', hitTick >= 200 && hitTick <= 600, `tick=${hitTick}`)
    r.check('the hit costs a life, drops to dead, and grants 96 ticks', st.lives === 2 && st.phase === 'dead' && st.invuln === INVULN_TICKS, `lives=${st.lives} phase=${st.phase} invuln=${st.invuln}`)
    for (let i = 0; i < 200 && st.phase === 'dead'; i++) tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check('respawn: back on the rail at the origin, invulnerable, world cleared',
        st.phase === 'rail' && st.x === 0 && st.y === 3 && st.invuln === INVULN_TICKS && st.ebullets.length === 0,
        `phase=${st.phase} x=${st.x} y=${st.y} invuln=${st.invuln}`)
}

// ---- the ring economy: fly through a SKYRING, bank +500 -----------------------
{
    const st = makeRun(0, 0)
    st.phase = 'rail'
    st.invuln = 99999 // isolate the economy from the traffic
    const ring = st.events.find((e) => e.kind === 'ring')
    r.check('the rail carries SKYRINGS', !!ring && ring.kind === 'ring')
    st.d = ring.d - 3
    st.x = ring.x0
    st.y = ring.y0
    let scored = false
    for (let i = 0; i < 60; i++) {
        tickBigLoop(st, { x: 0, y: 0, shoot: false })
        if (st.score >= 500) { scored = true; break }
    }
    r.check('flying through a SKYRING banks exactly +500 with the banner', scored && st.score === 500 && st.msg === 'SKYRING +500', `score=${st.score} msg=${st.msg}`)
}

// ---- the registered contract pattern survives 600 ticks ----------------------
{
    // Mirrors PATTERNS['big-loop'] in scripts/lib/contractGames.mjs and the
    // pad→input mapping in index.jsx: a weaving, firing rider lives.
    const pat = (i) => ({ a: i % 9 < 7, right: i % 151 < 45, left: i % 151 >= 100 && i % 151 < 145, up: i % 97 < 30, down: i % 97 >= 65 && i % 97 < 95 })
    const st = makeRun(0, 0)
    st.phase = 'rail'
    let threw = false
    try {
        for (let i = 0; i < 600; i++) {
            const p = pat(i)
            tickBigLoop(st, { x: (p.right ? 1 : 0) - (p.left ? 1 : 0), y: (p.up ? 1 : 0) - (p.down ? 1 : 0), shoot: !!p.a })
        }
    } catch { threw = true }
    r.check('the contract pattern runs 600 ticks without throwing', !threw)
    r.check('the contract rider survives its opening ring with all 3 lives', st.phase === 'rail' && st.lives === 3 && st.d > 100, `phase=${st.phase} lives=${st.lives} d=${st.d.toFixed(0)}`)
}

// ---- the state is JSON-safe (snapshot/restore contract) -----------------------
{
    const st = makeRun(0, 3)
    st.phase = 'rail'
    for (let i = 0; i < 300; i++) tickBigLoop(st, plan(st))
    let roundTrip = true
    try {
        const copy = JSON.parse(JSON.stringify(st))
        roundTrip = copy.seed === st.seed && copy.score === st.score && copy.events.length === st.events.length
    } catch { roundTrip = false }
    r.check('the run state survives a JSON round-trip (snapshot/restore)', roundTrip)
}

// ---- the attract surface ------------------------------------------------------
{
    r.check('the attract has messages and a press prompt', Array.isArray(MESSAGES) && MESSAGES.length > 0 && MESSAGES.every((m) => typeof m === 'string') && typeof PRESS === 'string' && PRESS.includes('PRESS'), `${MESSAGES.length} messages`)
    const fns = ['sfxShoot', 'sfxKill', 'sfxHurt', 'sfxRing', 'sfxLoop', 'sfxBoss', 'sfxClear', 'sfxGameover']
    r.check('all eight sfx voices exist as functions', fns.every((f) => typeof SFX[f] === 'function'), fns.filter((f) => typeof SFX[f] !== 'function').join(',') || 'all present')
}

// ---- mutants: prove the checks can fail --------------------------------------
// NOTE: plant() refuses a dirty tree (#2047/#2049) — run --mutate only from a
// committed state.
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/bigloopcheck.mjs'
    const MUTANTS = [
        ['the rail never loops', 'src/games/BigLoop/sim.js', 'loops: [[900, 36]]', 'loops: []'],
        ['THE LONG cannot die', 'src/games/BigLoop/sim.js', 'st.boss.hp--', 'st.boss.hp -= 0'],
        ['steering is dead', 'src/games/BigLoop/sim.js', 'export const STEER = { ax: 11, ay: 8, damp: 0.82 }', 'export const STEER = { ax: 0, ay: 0, damp: 0.82 }'],
        ['the seed salt is ignored', 'src/games/BigLoop/sim.js', 'const SEED_SALT = 7919', 'const SEED_SALT = 0'],
        ['respawn skips invulnerability', 'src/games/BigLoop/sim.js', 'st.x = 0; st.y = 3; st.invuln = INVULN_TICKS', 'st.x = 0; st.y = 3; st.invuln = 0'],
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