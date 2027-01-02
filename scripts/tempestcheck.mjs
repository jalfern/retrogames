// TEMPEST — scripts/tempestcheck.mjs : the self-verifying harness. Node only, no
// browser. It imports the SAME sim/planner the cabinet drives and proves it
// boots, its rules hold, and it can be won — then (with --mutate) breaks
// load-bearing lines and requires each to go red.
//
// Run:  npm run tempestcheck  [-- --mutate]
//
//   determinism   identical seed + script → identical hash, tick for tick; no
//                 Math.random anywhere in the sim path.
//   geometry      the tube is a closed ring: player and enemy perimeter
//                 coordinates always live in [0, faces), motion is continuous,
//                 and the level table really cycles 16·16·32·96.
//   the rules     climbers never stall; the rim kills at ANY longitude (the
//                 cabinet rule); bullets kill the face they run down; firing from
//                 an edge line sends the super bullet, which pierces and rakes
//                 both faces flanking the edge; flippers hinge, pulsers home,
//                 spinners dive; waves spawn to budget, clear, advance and pay;
//                 an extra ship every 10,000; four losses end the run.
//   the win       the autopilot clears all four waves DEATHLESS on four seeds,
//                 and the whole campaign re-wins deathless under a uniform
//                 handicap of 2 units (slower guns, slower shots, denser tube)
//                 but LOSES at 3 — so the economy is load-bearing, not padding.

import { readFileSync } from 'node:fs'
import { makeGame, step, stateHash, CFG, LEVELS, TARGET_WAVES, waveSize, wrapDelta, SCORE, WAVE_BONUS, playerSpeed } from '../src/games/Tempest/sim.js'
import { plan, runCampaign, decide } from '../src/games/Tempest/planner.js'
import { drawTube, drawEnemies, drawBullets, drawZaps, posAt, CX, CY } from '../src/games/Tempest/art.js'

let pass = 0, fail = 0
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log(`  ok   ${name}`) } else { fail++; console.log(`  FAIL ${name}${detail ? '  — ' + detail : ''}`) } }
const section = (t) => console.log(`\u001b[1m${t}\u001b[0m`)

// scenario sandbox: fresh game, spawn queue frozen so a kill never trips the
// wave-clear mid-scenario
const sandbox = () => {
    const g = makeGame(1)
    g.spawned = 3
    g.spawnT = 1e9
    g.enemies = []
    g.bullets = []
    return g
}

section('BOOT + DETERMINISM')
{
    const runs = [1, 7, 42, 1337].map((s) => runCampaign(s))
    ok('autopilot clears all four waves on four seeds', runs.every(({ g }) => g.end === 'win'), runs.map(({ g }) => g.end).join(','))
    ok('every campaign is deathless', runs.every(({ deaths }) => deaths === 0), runs.map(({ deaths }) => deaths).join(','))
    ok('campaigns finish inside the tick budget', runs.every(({ ticks }) => ticks > 500 && ticks < 43200), runs.map(({ ticks }) => ticks).join(','))
}
{
    const a = makeGame(1), b = makeGame(1)
    const scr = plan(1).script
    const ha = [], hb = []
    for (let i = 0; i < 600; i++) {
        const inp = scr[i] || { left: false, right: false, fire: false }
        step(a, inp); step(b, inp)
        if (i % 97 === 0) { ha.push(stateHash(a)); hb.push(stateHash(b)) }
    }
    ok('identical script → identical state hash (no wall-clock)', ha.length > 4 && ha.every((h, i) => h === hb[i]))
}
{
    const src = ['sim.js', 'planner.js'].map((f) => readFileSync(new URL(`../src/games/Tempest/${f}`, import.meta.url), 'utf8')).join('\n')
    ok('no Math.random in the sim path', !/Math\.random\s*\(/.test(src))
}

section('GEOMETRY')
ok('level table cycles the cabinet geometry 16·16·32·96', LEVELS.map((l) => l.faces).join(',') === '16,16,32,96' && LEVELS.map((l) => l.ridge).join(',') === '0,1,0,1')
ok('wrapDelta folds the ring', wrapDelta(3, 16) === 3 && wrapDelta(13, 16) === -3 && Math.abs(wrapDelta(80, 96) - (-16)) < 1e-9)
{
    const g = makeGame(7)
    const scr = plan(7).script
    let pBad = 0, aBad = 0, jumpBad = 0, stallBad = 0
    let prevA = new Map()
    for (let i = 0; i < scr.length && !g.end; i++) {
        const n = g.faces
        step(g, scr[i], 1 / 60)
        if (g.p < 0 || g.p >= n) pBad++
        for (const e of g.enemies) {
            if (e.A < 0 || e.A >= n) aBad++
            const pa = prevA.get(e.id)
            if (pa !== undefined) {
                const maxStep = (Math.max(CFG.spinOrbit, CFG.pulseHome * (n / 16), 1 / CFG.flipPeriod) / 60) * 1.6
                let d = Math.abs(wrapDelta(e.A - pa, n))
                if (d > maxStep) jumpBad++
                const ptd = g.enemies.find((x) => x.id === e.id)
                if (!ptd) continue
            }
            prevA.set(e.id, e.A)
        }
    }
    ok('player coordinate lives on [0, faces)', pBad === 0, `${pBad}`)
    ok('enemy coordinates live on [0, faces)', aBad === 0, `${aBad}`)
    ok('all motion is continuous (no teleporting across the ring)', jumpBad === 0, `${jumpBad}`)
    void stallBad
}

section('THE RULES')
{
    const g = makeGame(5)
    let stalled = 0
    const prevT = new Map()
    const scr = plan(5).script
    for (let i = 0; i < scr.length && !g.end; i++) {
        step(g, scr[i], 1 / 60)
        for (const e of g.enemies) {
            const pt = prevT.get(e.id)
            if (pt !== undefined && !(e.t > pt)) stalled++
            prevT.set(e.id, e.t)
        }
    }
    ok('climbers never stall toward the rim', stalled === 0, `${stalled}`)
}
{
    const g = sandbox()
    g.enemies = [{ id: 901, type: 'flip', A: (g.p + 2) % g.faces, t: 0.992, spd: 0.08, flipDir: 1, stage: 0, stageT: 0, diving: false }]
    const lives = g.lives
    for (let i = 0; i < 30 && g.lives === lives; i++) step(g, { left: false, right: false, fire: false })
    ok('the rim kills an arrival at your end', g.lives === lives - 1 && g.events.some((e) => e.kind === 'death'))
}
{
    const g = sandbox()
    g.enemies = [{ id: 902, type: 'flip', A: (g.p + g.faces / 2) % g.faces, t: 0.992, spd: 0.08, flipDir: 1, stage: 0, stageT: 0, diving: false }]
    const lives = g.lives
    for (let i = 0; i < 30 && g.lives === lives; i++) step(g, { left: false, right: false, fire: false })
    ok('the rim kills on the OPPOSITE longitude too (the cabinet rule)', g.lives === lives - 1)
}
{
    const g = sandbox()
    g.enemies = [{ id: 903, type: 'flip', A: 5.5, t: 0.5, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false }]
    g.p = 5.5
    step(g, { left: false, right: false, fire: true })
    let guard = 0
    while (g.enemies.length && guard++ < 60) step(g, { left: false, right: false, fire: false })
    ok('a bullet kills the enemy riding its face', g.enemies.length === 0)
    ok('the kill banks the flipper value', g.score >= SCORE.flip, `score ${g.score}`)
}
{
    const g = sandbox()
    g.enemies = [{ id: 904, type: 'flip', A: 9.5, t: 0.5, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false }]
    g.p = 5.5
    step(g, { left: false, right: false, fire: true })
    for (let i = 0; i < 90; i++) step(g, { left: false, right: false, fire: false })
    ok('a bullet on a different face misses cleanly', g.enemies.length === 1 && g.bullets.length === 0)
}
{
    const g = sandbox()
    g.p = 5.02
    step(g, { left: false, right: false, fire: true })
    ok('standing on an edge line loads the super bullet', g.events.some((e) => e.kind === 'super') && g.bullets.some((b) => b.super))
}
{
    const g = sandbox()
    g.p = 5.0
    g.enemies = [
        { id: 905, type: 'flip', A: 4.5, t: 0.55, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false },
        { id: 906, type: 'flip', A: 5.5, t: 0.38, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false },
    ]
    step(g, { left: false, right: false, fire: true })
    let guard = 0
    while (g.enemies.length && guard++ < 90) step(g, { left: false, right: false, fire: false })
    ok('the super bullet rakes BOTH faces of the edge', g.enemies.length === 0, `left ${g.enemies.length}`)
    ok('it chain-kills for the full value', g.score >= SCORE.flip * 2 && g.superKills === 2, `score ${g.score} supers ${g.superKills}`)
}
{
    const g = sandbox()
    g.p = 5.5
    g.enemies = [
        { id: 907, type: 'flip', A: 5.4, t: 0.55, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false },
        { id: 908, type: 'flip', A: 5.6, t: 0.42, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false },
    ]
    step(g, { left: false, right: false, fire: true })
    let guard = 0
    while (g.bullets.length && guard++ < 90) step(g, { left: false, right: false, fire: false })
    ok('a normal bullet dies on its first kill', g.enemies.length === 1)
}
{
    const g = sandbox()
    const e = { id: 909, type: 'flip', A: 5.2, t: 0.2, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false }
    g.enemies = [e]
    const faces = new Set()
    let dirBad = 0
    for (let i = 0; i < 240; i++) {
        const pa = e.A
        step(g, { left: false, right: false, fire: false })
        if (!g.enemies.includes(e)) break
        let d = wrapDelta(e.A - pa, g.faces)
        if (d < -1e-9) dirBad++
        faces.add(Math.floor(e.A))
    }
    ok('flippers hinge across face boundaries, one direction, continuously', faces.size >= 2 && dirBad === 0, `faces ${faces.size} dirBad ${dirBad}`)
}
{
    const g = sandbox()
    g.p = 8
    const e = { id: 910, type: 'pulse', A: 4, t: 0.2, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false }
    g.enemies = [e]
    const d0 = Math.abs(wrapDelta(e.A - g.p, g.faces))
    for (let i = 0; i < 90; i++) step(g, { left: false, right: false, fire: false })
    const d1 = Math.abs(wrapDelta(e.A - g.p, g.faces))
    ok('pulsers curve toward the player (they fly straight at you)', d1 < d0 - 0.5, `d0 ${d0.toFixed(2)} d1 ${d1.toFixed(2)}`)
    ok('pulser convergence beats its climb: it meets you', e.t < 1, `t ${e.t.toFixed(2)}`)
}
{
    const g = sandbox()
    const e = { id: 911, type: 'spin', A: 3, t: 0.36, spd: 0.07, flipDir: 1, stage: 0, stageT: 0, diving: false }
    g.enemies = [e]
    let preSpeed = 0
    for (let i = 0; i < 12; i++) { const t0 = e.t; step(g, { left: false, right: false, fire: false }); preSpeed = e.t - t0 }
    let guard = 0
    while (!e.diving && guard++ < 120) step(g, { left: false, right: false, fire: false })
    let postSpeed = 0
    for (let i = 0; i < 12 && g.enemies.includes(e); i++) { const t0 = e.t; step(g, { left: false, right: false, fire: false }); postSpeed = e.t - t0 }
    ok('spinners lock and dive at more than double the orbit climb', e.diving && postSpeed > preSpeed * 2, `pre ${preSpeed.toFixed(5)} post ${postSpeed.toFixed(5)}`)
}
{
    const g = makeGame(2)
    const target = waveSize(1, g.faces)
    for (let i = 0; i < 60 * 25; i++) step(g, { left: false, right: false, fire: false })
    ok('a wave spawns exactly to its budget', g.spawned === target, `spawned ${g.spawned} want ${target}`)
}
{
    const g = sandbox()
    g.spawned = waveSize(1, g.faces)
    const before = g.score
    step(g, { left: false, right: false, fire: false })
    ok('a cleared wave advances and pays its bonus', g.level === 2 && g.score - before === WAVE_BONUS * 1, `level ${g.level} gain ${g.score - before}`)
}
{
    const g = sandbox()
    g.score = 9990
    g.enemies = [{ id: 912, type: 'pulse', A: 5.5, t: 0.5, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false }]
    g.p = 5.5
    const lives = g.lives
    step(g, { left: false, right: false, fire: true })
    let guard = 0
    while (g.enemies.length && g.lives === lives && guard++ < 90) step(g, { left: false, right: false, fire: false })
    ok('every 10,000 buys an extra ship', g.lives === lives + 1 && g.nextLife === 20000, `lives ${g.lives} next ${g.nextLife} score ${g.score}`)
}
{
    const g = sandbox()
    g.enemies = [{ id: 913, type: 'flip', A: g.p, t: 0.995, spd: 0.08, flipDir: 1, stage: 0, stageT: 0, diving: false }]
    const score = g.score
    for (let i = 0; i < 30 && g.lives === 4; i++) step(g, { left: false, right: false, fire: false })
    ok('a death resets the wave but keeps level and score', g.lives === 3 && g.level === 1 && g.score === score && g.spawned === 0)
}
{
    const g = sandbox()
    for (let k = 0; k < 4; k++) {
        g.enemies = [{ id: 920 + k, type: 'flip', A: g.p, t: 0.995, spd: 0.08, flipDir: 1, stage: 0, stageT: 0, diving: false }]
        g.spawned = 3
        g.spawnT = 1e9
        for (let i = 0; i < 30 && g.lives === 4 - k; i++) step(g, { left: false, right: false, fire: false })
    }
    ok('four arrivals end the run', g.end === 'over' && g.lives === 0, `lives ${g.lives} end ${g.end}`)
}
{
    const r = plan(0)
    ok('the demo campaign terminates in a win at wave four', r.won, `end won=${r.won}`)
    ok('a full four-wave campaign pays its wave bonuses', r.score >= (1 + 2 + 3 + 4) * WAVE_BONUS, `score ${r.score}`)
}

section('THE SUPERZAPPER (#13386)')
{
    // the first wipe: every enemy on the field dies, nothing banks, one charge spent
    const g = sandbox()
    g.enemies = [
        { id: 911, type: 'flip', A: 4.5, t: 0.5, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false },
        { id: 912, type: 'pulse', A: 8.5, t: 0.4, spd: 0.05, flipDir: 1, stage: 1, stageT: 0, diving: false },
        { id: 913, type: 'spin', A: 12.5, t: 0.3, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false },
    ]
    const score0 = g.score
    step(g, { left: false, right: false, fire: false, zap: true })
    ok('the first SuperZapper wipes the whole field', g.enemies.length === 0, `${g.enemies.length} left`)
    ok('the wipe banks nothing (the cabinet law)', g.score === score0, `score ${g.score}`)
    ok('the wipe spends one of two charges', g.zapCharges === CFG.zapUses - 1, `${g.zapCharges}`)
    ok('the wipe is heard as one superzap of three', g.events.some((e) => e.kind === 'superzap' && e.kills === 3 && !e.second))
}
{
    // edge trigger: a held zap key cannot drain the bank
    const g = sandbox()
    g.enemies = [{ id: 914, type: 'flip', A: 4.5, t: 0.5, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false }]
    for (let i = 0; i < 30; i++) step(g, { left: false, right: false, fire: false, zap: true })
    ok('a held SuperZapper fires once, not per tick', g.zapCharges === CFG.zapUses - 1 && g.enemies.length === 0, `${g.zapCharges}`)
}
{
    // the second zap takes one enemy, banks its value, and empties the bank
    const g = sandbox()
    g.zapCharges = 1
    g.enemies = [
        { id: 915, type: 'flip', A: 4.5, t: 0.5, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false },
        { id: 916, type: 'flip', A: 8.5, t: 0.4, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false },
    ]
    step(g, { left: false, right: false, fire: false, zap: true })
    ok('the second SuperZapper takes exactly one', g.enemies.length === 1, `${g.enemies.length} left`)
    ok('the single kill banks the enemy value', g.score === SCORE.flip, `score ${g.score}`)
    ok('the bank empties', g.zapCharges === 0)
    step(g, { left: false, right: false, fire: false, zap: false })
    step(g, { left: false, right: false, fire: false, zap: true })
    ok('an empty bank is a misfire, not a crash', g.zapCharges === 0 && g.enemies.length === 1)
}
{
    // recharge: a cleared wave and a death restart both bring the bank back
    const g = sandbox()
    g.enemies = []
    g.spawned = 999
    step(g, { left: false, right: false, fire: false })
    ok('a cleared wave recharges the SuperZapper', g.zapCharges === CFG.zapUses, `${g.zapCharges}`)
    const g2 = sandbox()
    g2.enemies = [{ id: 917, type: 'flip', A: (g2.p + 2) % g2.faces, t: 0.995, spd: 0.2, flipDir: 1, stage: 0, stageT: 0, diving: false }]
    for (let i = 0; i < 20 && g2.lives === 4; i++) step(g2, { left: false, right: false, fire: false })
    ok('a death restarts the wave with a full bank', g2.zapCharges === CFG.zapUses, `${g2.zapCharges}`)
}
{
    // a zap on an empty field is a misfire: the charge stays in the bank
    const g = sandbox()
    step(g, { left: false, right: false, fire: false, zap: true })
    ok('a zap on an empty field keeps its charge', g.zapCharges === CFG.zapUses)
}
{
    // determinism: the zap lives in the hash, so seeded replays stay bit-exact
    const mk = () => {
        const g = makeGame(7)
        g.spawned = 3; g.spawnT = 1e9
        g.enemies = [{ id: 918, type: 'flip', A: 4.5, t: 0.5, spd: 0.05, flipDir: 1, stage: 0, stageT: 0, diving: false }]
        return g
    }
    const a = mk(), b = mk()
    for (let i = 0; i < 5; i++) { step(a, { left: false, right: false, fire: false }); step(b, { left: false, right: false, fire: false }) }
    step(a, { left: false, right: false, fire: false, zap: true })
    step(b, { left: false, right: false, fire: false, zap: true })
    ok('the zap is in the state hash (replays stay bit-exact)', stateHash(a) === stateHash(b))
}
{
    // the pad declares the ZAP face and the shell hears its code
    const reg = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    const at = reg.indexOf("path: '/tempest'")
    ok('the Tempest pad declares the ZAP face on the cabinet key', at >= 0 && reg.slice(at, at + 400).includes("label: 'ZAP', code: 'KeyX'"))
    const src = readFileSync(new URL('../src/games/Tempest/index.jsx', import.meta.url), 'utf8')
    ok('the shell hears KeyX as the zap', src.includes("zap: held.has('KeyX')"))
}

section('PILOT HONESTY')
{
    const g = makeGame(3)
    const mem = { id: null }
    let badKeys = 0, badVals = 0, nonFinite = 0
    for (let i = 0; i < 2400 && !g.end; i++) {
        const inp = decide(g, mem)
        const keys = Object.keys(inp).sort().join(',')
        if (keys !== 'fire,left,right') badKeys++
        if (!Object.values(inp).every((v) => typeof v === 'boolean')) badVals++
        if (!Number.isFinite(g.p) || !Number.isFinite(g.score)) nonFinite++
        step(g, inp, 1 / 60)
    }
    ok('the pilot only ever asks for left/right/fire', badKeys === 0 && badVals === 0)
    ok('the state never goes non-finite under pilot control', nonFinite === 0)
    ok('the pilot cannot ask for a cheat outside the rules', typeof playerSpeed(g) === 'number' && playerSpeed(g) === CFG.playerRev * g.faces)
}

section('THE WIN + SLACK')
{
    const base = { cd: CFG.fireCooldown, bs: CFG.bulletSpeed, gap: CFG.spawnGap, cb: CFG.climbBase }
    const handicap = (x) => {
        CFG.fireCooldown = base.cd + x * 0.2
        CFG.bulletSpeed = Math.max(0.15, base.bs - x * 0.22)
        CFG.spawnGap = Math.max(0.1, base.gap - x * 0.09)
        CFG.climbBase = base.cb + x * 0.015
    }
    const restore = () => { CFG.fireCooldown = base.cd; CFG.bulletSpeed = base.bs; CFG.spawnGap = base.gap; CFG.climbBase = base.cb }
    handicap(2)
    const runs2 = [1, 7, 42, 1337].map((s) => runCampaign(s))
    restore()
    ok('slack: the campaign still wins deathless with a uniform 2-unit handicap', runs2.every(({ g, deaths }) => g.end === 'win' && deaths === 0))
    handicap(3)
    const runs3 = [1, 7, 42, 1337].map((s) => runCampaign(s))
    restore()
    ok('slack: at handicap 3 it LOSES — the guns/tube economy is load-bearing', runs3.some(({ g, deaths }) => g.end !== 'win' || deaths > 0))
}

section('ART — depth variants, hinged flipper, trails, glow (#298)')
{
    const recCtx = () => {
        const rec = { strokes: 0, lines: [], widths: [], grad: 0, style: [], alphas: [] }
        let ox = 0, oy = 0, sx = 1, sy = 1
        const ctx = new Proxy({ lineWidth: 1, globalAlpha: 1 }, {
            get(t, k) {
                if (k === 'stroke') return () => { rec.strokes++ }
                if (k === 'createRadialGradient') return () => { rec.grad++; return { addColorStop() {} } }
                if (k === 'translate') return (x, y) => { ox = x; oy = y }
                if (k === 'scale') return (x, y) => { sx = x; sy = y }
                if (k === 'moveTo') return (x, y) => { rec.lines.push(['m', ox + sx * x, oy + sy * y]) }
                if (k === 'lineTo') return (x, y) => { rec.lines.push(['l', ox + sx * x, oy + sy * y]) }
                if (k in t) return t[k]
                return () => {}
            },
            set(t, k, v) {
                if (k === 'lineWidth') rec.widths.push(v)
                if (k === 'strokeStyle') rec.style.push(v)
                if (k === 'globalAlpha') rec.alphas.push(v)
                t[k] = v
                return true
            },
        })
        return { ctx, rec }
    }
    const drawEnemy = (type, t, A = 3.3) => {
        const { ctx, rec } = recCtx()
        const g = { faces: 16, ridge: 0, level: 1, p: 0, enemies: [{ id: 1, type, A, t, spd: 0.1, flipDir: 1, stage: 0, stageT: 0, diving: false }] }
        drawEnemies(ctx, g, 40)
        return rec
    }
    for (const type of ['flip', 'pulse', 'spin']) {
        const far = drawEnemy(type, 0.15).strokes
        const mid = drawEnemy(type, 0.55).strokes
        const near = drawEnemy(type, 0.92).strokes
        ok(`${type} gains detail with depth (${far}<${mid}<${near})`, far < mid && mid < near, `far ${far} mid ${mid} near ${near}`)
    }
    {
        const rec = drawEnemy('flip', 0.55, 3.02)
        const ang = (x, y) => Math.atan2(y - CY, x - CX)
        const hinge = rec.lines.slice(0, 2)
        const along = hinge.length === 2 && Math.abs(ang(hinge[0][1], hinge[0][2]) - ang(hinge[1][1], hinge[1][2])) < 0.02
        ok('flipper hinge axis lies along the radial edge line', along, JSON.stringify(hinge))
    }
    {
        const norm = recCtx(); drawBullets(norm.ctx, { faces: 16, ridge: 0, level: 1, p: 0, bullets: [{ A: 5.5, t: 0.5, super: false }] })
        const sup = recCtx(); drawBullets(sup.ctx, { faces: 16, ridge: 0, level: 1, p: 0, bullets: [{ A: 5.0, t: 0.5, super: true }] })
        const seg0 = (rec) => { const l = rec.lines; return l.length >= 2 ? Math.hypot(l[1][1] - l[0][1], l[1][2] - l[0][2]) : 0 }
        ok('normal bullet has a 3-point trail', norm.rec.strokes >= 3, `strokes ${norm.rec.strokes}`)
        ok('super trail is longer than the normal one', seg0(sup.rec) > seg0(norm.rec) * 1.4, `${seg0(sup.rec).toFixed(1)} vs ${seg0(norm.rec).toFixed(1)}`)
        ok('super gets a double-wide stroke', Math.max(...sup.rec.widths) >= 4 && Math.max(...norm.rec.widths) < 3, `super max w ${Math.max(...sup.rec.widths)}, normal max w ${Math.max(...norm.rec.widths)}`)
    }
    {
        const plain = recCtx(); drawTube(plain.ctx, { faces: 16, ridge: 0, level: 1, p: 0 }, 40)
        ok('far center breathes: tube draws a radial glow gradient', plain.rec.grad >= 1, `grad calls ${plain.rec.grad}`)
        const ovr = recCtx(); drawTube(ovr.ctx, { faces: 16, ridge: 0, level: 2, p: 0 }, 40, { hue: '#abcdef', alpha: 0.5 })
        ok('drawTube honours a hue override (wave cross-fade ready)', ovr.rec.style[0] === '#abcdef', `first stroke ${ovr.rec.style[0]}`)
    }
    {
        // #3617 — the tube must READ as deep: edges dim far→near, hoops in between
        const g16 = { faces: 16, ridge: 0, level: 1, p: 0 }
        const t16 = recCtx(); drawTube(t16.ctx, g16, 40)
        const lo = Math.min(...t16.rec.alphas), hi = Math.max(...t16.rec.alphas)
        ok('edges fade with depth: darkest far segment <=0.2, rim stays >=0.5 (#3617)', lo <= 0.2 && hi >= 0.5, `alpha ${lo}..${hi}`)
        const rOf = (x, y) => Math.hypot(x - CX, y - CY)
        const RNp = rOf(posAt(g16, 0, 1).x, posAt(g16, 0, 1).y)
        const RFp = rOf(posAt(g16, 0, 0).x, posAt(g16, 0, 0).y)
        const subs = []; let cur = null
        for (const [k, x, y] of t16.rec.lines) {
            if (k === 'm') { if (cur) subs.push(cur); cur = [rOf(x, y)] } else if (cur) cur.push(rOf(x, y))
        }
        if (cur) subs.push(cur)
        const hoops = subs.filter((r) => r.length >= 8 && Math.max(...r) - Math.min(...r) < 3 && Math.max(...r) < RNp - 40 && Math.min(...r) > RFp + 40)
        ok('two depth hoops carve the tunnel between far ring and rim (#3617)', hoops.length === 2, `hoops ${hoops.length}`)
    }
    {
        const hot = recCtx(); drawZaps(hot.ctx, { faces: 16, ridge: 0, level: 1, p: 0 }, [{ A: 3, life: 12 }])
        const dim = recCtx(); drawZaps(dim.ctx, { faces: 16, ridge: 0, level: 1, p: 0 }, [{ A: 3, life: 3 }])
        const alpha = (rec) => Number(/rgba\([^)]*,([\d.]+)\)/.exec(rec.style[0])[1])
        ok('edge zap flashes and decays along the full edge', hot.rec.strokes === 1 && dim.rec.strokes === 1 && alpha(hot.rec) > alpha(dim.rec) + 0.5, `zap ${alpha(hot.rec)} → ${alpha(dim.rec)}`)
    }
}

// #7003 — the entrance is heard. The sim has always announced every
// materialization (`emit(g, { kind: 'spawn', type, A })`); the renderer never
// consumed it, so enemies popped into the tube in silence. These pins hold BOTH
// sides of that contract: the sim emits one spawn per enemy (below), and the
// cabinet source answers the event with a faint, type-pitched, longitude-panned
// blip (source arm, below). Render-only by law — no pin here may require a sim
// change, and the seeded streams stay bit-exact.
section('THE ENTRANCE IS HEARD (#7003)')
{
    const g = makeGame(11)
    step(g, { left: false, right: false, fire: false })
    const first = g.events.find((e) => e.kind === 'spawn')
    ok('the first materialization announces itself', !!first && LEVELS[0].mix.includes(first.type) && first.A >= 0 && first.A < g.faces, JSON.stringify(first))
    {
        const g2 = makeGame(11)
        let announced = 0
        for (let i = 0; i < 60 * 15; i++) {
            step(g2, { left: false, right: false, fire: false })
            for (const e of g2.enemies) if (e.t > 0.85) e.t = 0.5 // harness mercy: the wave never ends, the rim never fires
            announced += g2.events.splice(0).filter((e) => e.kind === 'spawn').length
        }
        const want = waveSize(1, g2.faces)
        ok('every enemy entrance emits exactly one spawn', announced === want && g2.spawned === want, `announced ${announced} want ${want}`)
    }
    {
        const src = readFileSync(new URL('../src/games/Tempest/index.jsx', import.meta.url), 'utf8')
        const at = src.indexOf("e.kind === 'spawn'")
        const end = at >= 0 ? src.indexOf('} else if', at) : -1
        const arm = at >= 0 ? src.slice(at, end > at ? end : at + 420) : ''
        ok('the renderer answers entrances — handleEvents has a spawn arm', at >= 0, 'no spawn branch in index.jsx')
        ok('the spawn arm speaks — a swept blip, not silence', /playSweep\(/.test(arm), arm.slice(0, 100))
        ok('the blip is soft and faint (triangle, under the kill\'s 0.05)', /'triangle'/.test(arm) && /0\.03\d/.test(arm), arm.slice(0, 100))
        ok('each enemy type has its own voice', /SPAWN_BLIP\[e\.type\]/.test(src) && /pulse:/.test(src) && /flip:/.test(src) && /spin:/.test(src))
        ok('the blip is placed at the entrance longitude (pan)', /posAt\(/.test(arm) && /pan/.test(arm), arm.slice(0, 100))
    }
}

// #7033 — the tube hears them move. The entrance blip (#7003) announced
// arrivals, but enemies crossed the tube in silence until the rim alarm took
// over. The renderer now hums a faint per-type warble for the most rim-ward
// mid-tube enemy: flip clicks alternate with flipDir, pulse climbs a step per
// stage, spin dives low and long. Render-only by law — the pins audit the
// source and prove the sim never learned about it.
section('THE MOVEMENT IS HEARD (#7033)')
{
    const src = readFileSync(new URL('../src/games/Tempest/index.jsx', import.meta.url), 'utf8')
    const at = src.indexOf('if (--sustainT <= 0)')
    const end = src.indexOf('// ------------------------------------------------------------- render', at)
    const block = at >= 0 && end > at ? src.slice(at, end) : ''
    ok('the renderer hums a per-type warble while enemies cross the tube', at >= 0 && end > at, 'no sustain block in index.jsx')
    ok('the warble stays faint — four 0.01x volumes, under the kill\'s 0.05', (block.match(/0\.01\d/g) || []).length >= 4, block.slice(0, 120))
    ok('flip clicks alternate with the flip direction', /flipDir > 0 \? 150 : 186/.test(block), block.slice(0, 120))
    ok('pulse climbs a step per stage', /lead\.stage \* 70/.test(block), block.slice(0, 120))
    ok('spin dives low and long', /lead\.diving \? 74 : 118/.test(block) && /diving \? 0\.07 : 0\.05/.test(block), block.slice(0, 120))
    ok('the warble is placed at the enemy longitude (pan)', /posAt\(/.test(block) && /pan/.test(block), block.slice(0, 120))
    ok('the warble paces itself — a slow pulse, not a buzz', /sustainT = 18/.test(block), block.slice(0, 120))
    ok('the warble never touches the sim — sim.js stays silent about it', !/sustainT|warble/.test(readFileSync(new URL('../src/games/Tempest/sim.js', import.meta.url), 'utf8')), 'sim.js mentions the warble')
}

// --------------------------------------------------------------- mutants ----
if (process.argv.includes('--mutate')) {
    section('MUTANTS (each must be CAUGHT — the check must go red)')
    const expectRed = (name, fn) => { const caught = !fn(); ok(`mutant killed: ${name}`, caught) }

    expectRed('rim kill off (the tube stops caring)', () => {
        CFG.rimKill = false
        const g = sandbox()
        g.enemies = [{ id: 951, type: 'flip', A: g.p, t: 0.992, spd: 0.08, flipDir: 1, stage: 0, stageT: 0, diving: false }]
        const lives = g.lives
        step(g, { left: false, right: false, fire: false })
        CFG.rimKill = true
        return g.lives < lives
    })

    expectRed('lane kill off (bullets forget what a face is)', () => {
        CFG.laneKill = false
        const g = sandbox()
        g.enemies = [{ id: 952, type: 'flip', A: 5.5, t: 0.5, spd: 0.02, flipDir: 1, stage: 0, stageT: 0, diving: false }]
        g.p = 5.5
        step(g, { left: false, right: false, fire: true })
        for (let i = 0; i < 60; i++) step(g, { left: false, right: false, fire: false })
        CFG.laneKill = true
        return g.enemies.length === 0
    })

    expectRed('super pierce off (edge shots stop at the first body)', () => {
        CFG.superPierce = false
        const g = sandbox()
        g.p = 5.0
        g.enemies = [
            { id: 953, type: 'flip', A: 4.5, t: 0.55, spd: 0.02, flipDir: 1, stage: 0, stageT: 0, diving: false },
            { id: 954, type: 'flip', A: 5.5, t: 0.38, spd: 0.02, flipDir: 1, stage: 0, stageT: 0, diving: false },
        ]
        step(g, { left: false, right: false, fire: true })
        for (let i = 0; i < 90; i++) step(g, { left: false, right: false, fire: false })
        CFG.superPierce = true
        return g.enemies.length === 0 && g.superKills === 2
    })

    expectRed('scoring off (kills stop paying)', () => {
        CFG.scoreOn = false
        const g = sandbox()
        g.enemies = [{ id: 955, type: 'flip', A: 5.5, t: 0.5, spd: 0.02, flipDir: 1, stage: 0, stageT: 0, diving: false }]
        g.p = 5.5
        step(g, { left: false, right: false, fire: true })
        for (let i = 0; i < 60; i++) step(g, { left: false, right: false, fire: false })
        CFG.scoreOn = true
        return g.score >= SCORE.flip
    })
}

console.log(`\ntempestcheck: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
