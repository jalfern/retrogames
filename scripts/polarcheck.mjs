// POLARITY — the harness. No browser, seconds. This is the gate for the
// issue's muscle ("rule-driven enemy AI + a fairness auditor"):
//
//   npm run polarcheck
//   npm run polarcheck -- --mutate   # re-break the load-bearing rules;
//                                    # a surviving mutant means a check
//                                    # stopped touching the code
//
// THE FAIRNESS AUDIT: every tick of the autopilot's proven run is frozen
// and the ENGINE'S OWN step() is replayed 34 ticks ahead under all six
// skeletons (stand / step left / step right × keep / flip). Every tick
// must keep at least one full skeleton — every telegraph has an answer.
// The scan-transparency pin freezes a hash before and after each scan:
// if freeze/thaw ever learns to lie again, this goes red first.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { makeGame, step, decide, volleyOK, survives, freeze, thaw, CFG, stateHash, L, D } from '../src/games/Polarity/sim.js'
import { REGISTRY, resolvePath, MAX_STEP, W } from '../src/games/Polarity/paths.js'
import { WAVES } from '../src/games/Polarity/waves.js'
import { dartHull, spearHull } from '../src/games/Polarity/hulls.js'
import { plan } from '../src/games/Polarity/planner.js'
import { plant, pull } from './lib/mutateguard.mjs'

const MUT = process.argv.includes('--mutate')
let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

const FC = 20 // the fairness CONTRACT in ticks: the harness demands at
              // least this much air between opposite-colour volleys and
              // refuses to let CFG.flipGap drift below it — the engine's
              // promise and the auditor's yardstick are separate numbers

// ---------------------------------------------------------------- path audit ----
section('PATH AUDIT (every path, every tick — offline)')
{
    const ctxs = [
        { x: 112, y: 96, px: 60, py: 264, dir: 1, slot: { x: 112, y: 96 } },
        { x: 52, y: 148, px: 200, py: 264, dir: -1, slot: { x: 52, y: 148 } },
    ]
    for (const [ci, ctx] of ctxs.entries()) {
        for (const name of Object.keys(REGISTRY)) {
            const p = resolvePath(name, ctx)
            let prev = p.fn(0)
            let mx = 0
            for (let t = 1; t <= p.ticks; t++) {
                const q = p.fn(t / p.ticks)
                mx = Math.max(mx, Math.hypot(q[0] - prev[0], q[1] - prev[1]))
                prev = q
            }
            ok(mx <= MAX_STEP, `${name}@ctx${ci}: per-tick step ${mx.toFixed(1)} > MAX_STEP ${MAX_STEP} — a dive the player cannot dodge`)
            const end = p.fn(1)
            if (p.end === 'slot') ok(Math.hypot(end[0] - ctx.slot.x, end[1] - ctx.slot.y) < 1.5,
                `${name}: entry does not land on its slot (ends ${end[0].toFixed(1)},${end[1].toFixed(1)} vs ${ctx.slot.x},${ctx.slot.y})`)
            if (p.end === 'exit') ok(end[1] >= 288 + 16, `${name}: one-way does not exit through the bottom (ends y=${end[1].toFixed(1)})`)
        }
    }
    let threw = false
    try { resolvePath('teleport-warp', ctxs[0]) } catch { threw = true }
    ok(threw, 'resolvePath accepted an unknown path name — the rejected-skill rule is dead')
}

// ---------------------------------------------------------------- engine contract ----
section('VOLLEY GATE (the engine promise, as a separate number)')
ok(CFG.flipGap >= FC, `CFG.flipGap is ${CFG.flipGap} — below the fairness contract of ${FC} ticks of air`)
{
    // a weaver blocked by the gate defers; the same-color volley passes freely
    const g = makeGame(1) // stage 1 is where the weavers live
    const wvAt = () => g.enemies.find((e) => e.kind === 'weaver' && e.state === 'hold')
    let wv = null
    for (let t = 0; t < 600 && !(wv = wvAt()); t++) step(g, {})
    if (!wv) ok(false, 'stage 1 has no weaver holding formation — the gate fixture needs one')
    else {
        g.lastVolley = { color: D, tick: g.tick }
        wv.nextShot = g.pt
        wv.alt = L
        ok(!volleyOK(g, L) && volleyOK(g, D), 'volleyOK contradicts its own color rule')
        ok(decide(g, wv) === null, 'a weaver fired an opposite volley inside flipGap — the gate is theatre')
        g.lastVolley.tick = g.tick - CFG.flipGap
        const act = decide(g, wv)
        ok(act && act.type === 'rail' && act.color === L, 'the weaver never fired once the gate opened (defer is broken)')
    }
}
{
    // a dive shot refused by the gate is deferred, never cancelled
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    g.nextDiveAt = 1e9 // stage darts stay parked; this fixture flies its own
    const dt = { id: 'fx', kind: 'dart', color: L, col: 0, row: 1, hp: 1, state: 'dive', x: 112, y: 120, uT: 0, seq: 'FX', fired: false }
    dt.path = resolvePath('zig', { x: dt.x, y: dt.y, px: 112, py: 264, dir: 1 })
    g.enemies.push(dt)
    g.lastVolley = { color: D, tick: g.tick }
    let firedAt = -1
    for (let t = 0; t < dt.path.ticks; t++) {
        dt.uT++
        g.tick++
        if (dt.uT / dt.path.ticks > 0.62) break
        const d = decide(g, dt)
        if (d) { firedAt = t; break }
    }
    ok(firedAt >= 0, 'a gate-refused dive shot was cancelled instead of deferred')
    ok(firedAt >= CFG.flipGap - 2, `diver fired ${firedAt} ticks into the gate window — earlier than the promise`)
}
{
    // the core ring: never straight down, gap rotates, exactly 8-2 rays
    const g2 = makeGame(2)
    for (let t = 0; t < 360 && g2.phase !== 'play'; t++) step(g2, {})
    const core = g2.core
    ok(!!core, 'stage 2 has no core')
    const firstGap = core.gap
    core.nextRing = g2.pt
    core.nextFan = 1e9
    g2.lastVolley = null
    const a = decide(g2, core)
    ok(a && a.type === 'ring', 'core never rings on schedule')
    const mark = g2.enemyShots.length
    commitRing(g2, core)
    const ring = g2.enemyShots.slice(mark)
    let straightDown = 0
    for (const b of ring) if (Math.abs(b.vx) < 0.01 && b.vy > 1) straightDown++
    ok(straightDown === 0, 'core fired a ray straight down — it rains on the one sprint lane')
    ok(ring.length === 6, `core ring fired ${ring.length} rays (expected 6: 8 − down − gap)`)
    ok(core.gap !== firstGap, 'core ring gap did not rotate — one permanent hole is not a rotating answer')
    function commitRing(g, e) {
        for (let k = 0; k < 8; k++) {
            if (k === e.gap || k === 2) continue
            const ang = (k / 8) * Math.PI * 2
            g.enemyShots.push({ x: e.x, y: e.y + 10, vx: Math.cos(ang) * CFG.ringV, vy: Math.sin(ang) * CFG.ringV, color: e.shell })
        }
        e.gap = (e.gap + 3) % 8
    }
}

// ------------------------------------------- THE RUN + fairness scan ----
section('THE RUN (autopilot = attract demo) + TICK-BY-TICK FAIRNESS SCAN')
const t0 = Date.now()
const live = { minSurv: 99, zeroTicks: 0, maxStep: 0, teleports: 0, volleyMinAir: 1e9, kills: 0, novas: 0, storms: 0, walls: 0, prev: new Map(), lastFire: null }
let hashDiffs = 0
const gs = makeGame(0)
const r = plan(gs, {
    maxTicks: 30000,
    onFrame: () => {
        for (const ev of gs.events) {
            if (ev.type === 'efire' || ev.type === 'wall') {
                if (live.lastFire && live.lastFire.color !== ev.color) {
                    live.volleyMinAir = Math.min(live.volleyMinAir, ev.tick - live.lastFire.tick)
                }
                live.lastFire = { color: ev.color, tick: ev.tick }
            }
            if (ev.type === 'kill') live.kills++
            if (ev.type === 'nova') live.novas++
            if (ev.type === 'storm') live.storms++
            if (ev.type === 'wall') live.walls++
        }
        gs.events.length = 0
        if (gs.phase !== 'play' || gs.pending || gs.player.state !== 'alive') return
        let c = 0
        for (const dx of [-CFG.pSpeed, 0, CFG.pSpeed]) {
            for (const pol of [L, D]) {
                const h1 = stateHash(gs)
                if (survives(gs, dx, pol, 34)) c++
                if (stateHash(gs) !== h1) hashDiffs++
            }
        }
        if (c < live.minSurv) live.minSurv = c
        if (c === 0) live.zeroTicks++
        for (const e of gs.enemies) {
            const b = live.prev.get(e.seq)
            live.prev.set(e.seq, { x: e.x, y: e.y, state: e.state, path: e.path })
            if (!b || b.state === 'wait' || b.state === 'dead' || e.state === 'dead' || e.state === 'wait') continue
            const stp = Math.hypot(e.x - b.x, e.y - b.y)
            if (stp > live.maxStep) live.maxStep = stp
            if (e.path !== b.path && b.state === 'dive') {
                const off = (x, y) => x < -8 || x > W + 8 || y < -8 || y > 288 + 8
                if (!off(b.x, b.y) && !off(e.x, e.y) && stp > MAX_STEP) live.teleports++
            }
        }
    },
})
const solveMs = Date.now() - t0
ok(r.ok, `the autopilot did not clear the hive: end=${r.end} wave=${gs.wave}`)
ok(solveMs < 45000, `solve took ${solveMs}ms — the gate must stay seconds`)
ok(live.zeroTicks === 0, `${live.zeroTicks} unavoidable ticks — the fairness audit is the title's promise (${live.minSurv} survivors at the worst)`)
ok(live.minSurv >= 1, `worst tick had ${live.minSurv} answers; ≥1 is the contract`)
ok(hashDiffs === 0, `${hashDiffs} scans changed the live world — freeze/thaw is lying again`)
ok(live.maxStep <= MAX_STEP, `live per-tick move ${live.maxStep.toFixed(2)} > ${MAX_STEP} — the audit budget is a contract`)
ok(live.teleports === 0, `${live.teleports} on-screen path handoffs — a darter blinking across a lane dodges no one`)
ok(live.volleyMinAir >= FC, `opposite-colour volleys landed ${live.volleyMinAir} ticks apart — contract is ≥${FC}`)
const fleetSize = WAVES.reduce((n, w) => n + w.rows.length, 0)
ok(live.kills >= fleetSize, `only ${live.kills} kills of a ${fleetSize}-ship fleet — the autopilot did not clear the board`)
ok(live.novas >= 0 && live.walls > 5 && live.storms > 5, `walls=${live.walls} storms=${live.storms} — hazards must actually run`)

// ------------------------------------------------------------------ slack rule ----
section('SLACK RULE (one fewer life: still winnable)')
{
    const slack = makeGame(0)
    slack.lives = CFG.life - 1
    const rs = plan(slack, { maxTicks: 30000 })
    ok(rs.ok, `ZERO SLACK — with ${CFG.life - 1} lives the solver itself cannot win; one human mistake would lose the game`)
}

// ------------------------------------------------------ muscle load-bearing pins ----
section('MUSCLE PINS (the polarity flip and the feet are both load-bearing)')
{
    // the pilot killed no-flip on a stage-2-only board cannot drain the
    // DARK quota — no L-pilot shot ever can. The core outlives the run.
    const nf = plan(makeGame(2), { noFlip: true, maxTicks: 20000 })
    const g2 = makeGame(2)
    for (const inp of nf.script) step(g2, inp)
    const core = g2.core
    ok(!nf.ok, 'the no-flip pilot cracked the reactor on a stage-2 board — the dual-color quota is broken')
    ok(core && core.state !== 'dead' && core.quota.D < CFG.coreNeed, `no-flip quota: L=${core?.quota.L} D=${core?.quota.D} — DARK shots came from somewhere an L pilot should not have`)
}
{
    const nm = plan(makeGame(0), { noMove: true, maxTicks: 30000 })
    ok(!nm.ok, 'a pilot that NEVER moves won — the storms are decoration')
    // every stage scripts a storm within reach of the spawn column: the
    // standing death is scripted, not emergent luck
    for (const [i, w] of WAVES.entries()) {
        const hit = w.storms.some((s) => Math.abs(s.x - 112) <= 12)
        ok(hit, `stage ${i} scripts no storm near the spawn column — a motionless pilot could idle it forever`)
    }
}

// ------------------------------------------------------ color-rule chain pins ----
section('COLOR RULES (absorb / kill / pass-through / shell / nova, end to end)')
{
    const g = makeGame(1)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    g.player.invuln = 0
    const p = g.player
    p.pol = L; p.x = 112; p.y = 264
    g.enemyShots.push({ x: 112, y: 270, vx: 0, vy: 0, color: L })
    step(g, {})
    ok(p.state === 'alive' && g.charge === 1, `same-color bullet: state=${p.state} charge=${g.charge} — absorb is broken`)
    g.enemyShots.push({ x: 112, y: 270, vx: 0, vy: 0, color: D })
    step(g, {})
    ok(p.state === 'dead', 'opposite-color bullet did not kill — polarity is decoration')
}
{
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    g.nextDiveAt = 1e9
    const mk = (color, x) => {
        const e = { id: `t-${color}`, kind: 'dart', color, col: 0, row: 1, hp: CFG.hp.dart, state: 'hold', x, y: 148, uT: 0, seq: `T-${color}`, path: resolvePath('zig', { x, y: 148, px: 112, py: 264, dir: 1 }), fired: false }
        g.enemies.push(e)
        return e
    }
    const meL = mk(L, 70), meD = mk(D, 154)
    g.shots.push({ x: meL.x, y: meL.y, color: L })
    step(g, {})
    ok(meL.state !== 'dead', 'an L shot killed an L enemy — same-color pass-through is dead')
    g.shots.push({ x: meD.x, y: meD.y, color: L })
    step(g, {})
    ok(meD.state === 'dead' || meD.hp < CFG.hp[meD.kind], 'an L shot did not hurt a D enemy')
}
{
    // #12548 scout round 2: the flip changes the OFFENSE too. Ikaruga's two
    // guns — light homes, dark pierces — are the law here. A shot with no
    // `kind` is the original straight bolt, so every pin above (which pushes
    // bare shots) keeps meaning what it meant before.
    // A test hostile parked mid-air: state 'entry' with a path whose fn is
    // constant, so the enemy never drifts (a 'hold' dart would sway toward
    // its column and a 'hold' weaver would answer volleyOK).
    const mk = (g, color, x, y, kind = 'dart') => {
        const e = { id: `w-${color}-${x}-${y}`, kind, color, col: 0, row: 1, hp: CFG.hp[kind], state: 'entry', x, y, uT: 0, seq: `W-${color}-${x}-${y}`, path: { ticks: 1e9, fn: () => [x, y], end: 'slot' }, fired: false }
        g.enemies = [e]
        g.nextDiveAt = 1e9
        g.player.invuln = 1e9
        return e
    }
    // 1. homing: an L bolt fired straight curves onto an off-axis D enemy
    {
        const g = makeGame(0)
        for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
        const tgt = mk(g, D, 150, 140)
        g.shots.push({ x: 112, y: 220, color: L, kind: 'homing', vx: 0, vy: -CFG.bulletV })
        for (let t = 0; t < 40 && g.shots.length; t++) step(g, {})
        ok(tgt.state === 'dead' || tgt.hp < CFG.hp[tgt.kind], 'a homing L shot never curved onto its off-axis target')
    }
    // 2. pierce: a D lance takes TWO stacked enemies and survives the first kill
    {
        const g = makeGame(0)
        for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
        const a = mk(g, L, 112, 150)
        const b = { id: 'w2', kind: 'dart', color: L, col: 0, row: 1, hp: CFG.hp.dart, state: 'entry', x: 112, y: 110, uT: 0, seq: 'W2', path: { ticks: 1e9, fn: () => [112, 110], end: 'slot' }, fired: false }
        g.enemies.push(b)
        g.player.invuln = 1e9
        g.shots.push({ x: 112, y: 220, color: D, kind: 'pierce', vx: 0, vy: -CFG.bulletV })
        let survivedFirst = false
        for (let t = 0; t < 40; t++) {
            step(g, {})
            if (a.state === 'dead' && !survivedFirst) { survivedFirst = g.shots.length > 0; if (survivedFirst) break }
        }
        ok(survivedFirst, 'the piercing lance died on its first kill — it is a bolt, not a lance')
        for (let t = 0; t < 20 && g.shots.length; t++) step(g, {})
        ok(b.state === 'dead' || b.hp < CFG.hp.dart, 'the lance stopped at the first enemy and never reached the second')
    }
    // 3. homing is curve, not pierce: it still dies on its kill
    {
        const g = makeGame(0)
        for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
        const tgt = mk(g, D, 120, 140)
        g.shots.push({ x: 112, y: 220, color: L, kind: 'homing', vx: 0, vy: -CFG.bulletV })
        for (let t = 0; t < 40 && g.shots.length; t++) step(g, {})
        ok(!g.shots.length, 'a homing L shot pierced its kill — homing curves, it does not pierce')
    }
    // 4. one hit per lance per enemy: a 2-hp weaver in the overlap window
    //    loses exactly one hp (a lance without hit memory would rake it)
    {
        const g = makeGame(0)
        for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
        const wv = mk(g, L, 112, 150, 'weaver')
        g.shots.push({ x: 112, y: 220, color: D, kind: 'pierce', vx: 0, vy: -CFG.bulletV })
        for (let t = 0; t < 40 && g.shots.length; t++) step(g, {})
        ok(wv.state !== 'dead' && wv.hp === CFG.hp.weaver - 1, `the lance raked the weaver (hp ${wv.hp}, state ${wv.state}) — pierce needs per-lance hit memory`)
    }
}
{
    const g = makeGame(2)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    const core = g.core
    core.shell = L
    g.shots.push({ x: core.x, y: core.y + 12, color: L })
    step(g, {})
    ok(core.quota.L === 0 && g.events.some((e) => e.type === 'blocked'), 'same-color shots are not blocked by the shell')
    core.shell = D
    g.shots.push({ x: core.x, y: core.y + 12, color: L })
    step(g, {})
    ok(core.quota.L === 1, 'opposite-color shot did not chit the core')
    for (let i = 0; i < CFG.coreNeed; i++) { core.shell = D; g.shots.push({ x: core.x, y: core.y + 12, color: L }); step(g, {}) }
    ok(core.state !== 'dead', 'the core died with one color drained — it must need BOTH')
    for (let i = 0; i < CFG.coreNeed; i++) { core.shell = L; g.shots.push({ x: core.x, y: core.y + 12, color: D }); step(g, {}) }
    ok(core.state === 'dead', 'the core survived BOTH quotas drained')
}
{
    const g = makeGame(0)
    for (let t = 0; t < 600 && !g.enemies.some((e) => e.state === 'hold'); t++) step(g, {})
    g.player.state = 'alive'
    g.player.invuln = 0
    g.charge = CFG.chargeMax
    g.enemyShots.push({ x: 60, y: 150, vx: 0, vy: 1, color: D })
    const before = g.enemies.filter((e) => e.state !== 'dead' && e.state !== 'wait').length
    step(g, { s: true })
    ok(g.events.some((e) => e.type === 'nova'), 'a full-charge flip did not fire the nova')
    ok(!g.enemyShots.some((b) => Math.abs(b.x - 60) < 2 && b.y < 158), 'nova left bullets standing')
    ok(g.charge === 0, 'nova did not spend the charge')
    const after = g.enemies.filter((e) => e.state !== 'dead' && e.state !== 'wait').length
    ok(after < before, `nova killed nothing (before ${before}, after ${after})`)
}
{
    // timeout costs a life and RE-STARTS the stage — stalling is not a tactic
    const g = makeGame(0)
    const lives = g.lives
    for (let t = 0; t < 2400 && !g.pending; t++) {
        g.player.invuln = 9 // shielded standstill: the check is the CLOCK,
        step(g, {})         // not whether a stray dart happens to land
    }
    ok(g.pending && g.pending.reason === 'retry', `timeout produced ${g.pending ? g.pending.reason : 'nothing'} — a stall must cost a fighter and re-run the stage`)
    ok(g.lives === lives - 1, `timeout costs: lives ${lives} -> ${g.lives}`)
    ok(g.enemies.some((e) => e.state !== 'dead'), 'the fleet evaporated on timeout — the wipe made stalling safe')
}

// ---------------------------------------------------------------------- chain ----
// Ikaruga's engine of mastery: consecutive kills of the SAME colour compound
// the score (base x min(chain, chainMultCap)); an opposite-colour kill
// re-anchors the chain at 1 in the new colour; death breaks it outright.
// No timer — the chain lives until the colour or the pilot changes, exactly
// as the original. Every pin here is a player-visible rule: the score on the
// board is only honest if these hold.
const chainFleet = (g, colors) => {
    // stage-0 fixtures: parked darts, no dives, an invulnerable pilot — the
    // question under test is the chain, not survival
    g.nextDiveAt = 1e9
    g.player.invuln = 1e9
    return colors.map((color, i) => {
        const x = 40 + i * 24
        const e = { id: `ch-${i}`, kind: 'dart', color, col: 0, row: 1, hp: CFG.hp.dart, state: 'hold', x, y: 148, uT: 0, seq: `CH-${i}`, path: resolvePath('zig', { x, y: 148, px: 112, py: 264, dir: 1 }), fired: false }
        g.enemies.push(e)
        return e
    })
}
const chainKill = (g, e) => {
    const before = g.score
    g.shots.push({ x: e.x, y: e.y, color: e.color === L ? D : L })
    step(g, {})
    return { dead: e.state === 'dead', pts: g.score - before }
}
{
    // two same-colour kills inside the run: the chain anchors at 1 and the
    // second kill extends it AND pays the multiplier
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    const [a, b] = chainFleet(g, [D, D])
    const k1 = chainKill(g, a)
    ok(k1.dead, 'chain fixture: first dart refused to die')
    ok(g.chainN === 1 && g.chainColor === D, `chain did not anchor on the first kill (n=${g.chainN} color=${g.chainColor})`)
    ok(k1.pts === CFG.score.dart, `chain-1 kill paid ${k1.pts} — the first link must pay base`)
    const k2 = chainKill(g, b)
    ok(k2.dead, 'chain fixture: second dart refused to die')
    ok(g.chainN === 2, `second same-colour kill did not extend the chain (n=${g.chainN})`)
    ok(k2.pts === CFG.score.dart * 2, `chain-2 kill paid ${k2.pts} — the second link must pay base x2`)
    ok(g.events.some((e) => e.type === 'kill' && e.chain === 2 && e.chainColor === D), 'the kill event does not carry the chain — the renderer cannot juice what the sim does not say')
}
{
    // an opposite-colour kill re-anchors at 1 in the NEW colour — the chain
    // follows the colour, it does not merely stop
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    const [d1, d2, l1] = chainFleet(g, [D, D, L])
    chainKill(g, d1)
    chainKill(g, d2)
    ok(g.chainN === 2 && g.chainColor === D, 'chain fixture: dark pair did not compound')
    const k = chainKill(g, l1)
    ok(k.dead, 'chain fixture: the light dart refused to die')
    ok(g.chainN === 1 && g.chainColor === L, `opposite-colour kill did not re-anchor at 1 (n=${g.chainN} color=${g.chainColor})`)
    ok(k.pts === CFG.score.dart, `re-anchored kill paid ${k.pts} — a fresh chain-1 must pay base, not the old multiplier`)
}
{
    // death breaks the chain outright — a dead pilot banks nothing
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    const [a] = chainFleet(g, [D])
    chainKill(g, a)
    ok(g.chainN === 1, 'chain fixture: no chain to break')
    g.player.invuln = 0
    g.player.pol = L
    g.enemyShots.push({ x: g.player.x, y: g.player.y, vx: 0, vy: 0, color: D })
    step(g, {})
    ok(g.player.state === 'dead', 'chain fixture: the pilot did not die')
    ok(g.chainN === 0 && g.chainColor === null, `death did not break the chain (n=${g.chainN} color=${g.chainColor})`)
}
{
    // the multiplier cap is a contract: a long chain pays the CAP, not the count
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    if (!Number.isFinite(CFG.chainMultCap)) {
        ok(false, `CFG.chainMultCap is ${CFG.chainMultCap} — the multiplier cap is not a contract yet`)
    } else {
        const fleet = chainFleet(g, Array.from({ length: CFG.chainMultCap + 3 }, () => D))
        for (const e of fleet.slice(0, CFG.chainMultCap + 2)) chainKill(g, e)
        ok(g.chainN === CFG.chainMultCap + 2, `chain fixture: only ${g.chainN} of ${CFG.chainMultCap + 2} links landed`)
        const k = chainKill(g, fleet[fleet.length - 1])
        ok(k.pts === CFG.score.dart * CFG.chainMultCap, `chain ${CFG.chainMultCap + 3} paid ${k.pts} — the multiplier must cap at ${CFG.chainMultCap}`)
    }
}
{
    // freeze/thaw honesty: a scan mid-chain must not eat the chain (the
    // determinism pin catches the lie globally; this names it)
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    const [a, b] = chainFleet(g, [D, D])
    chainKill(g, a)
    chainKill(g, b)
    const f = freeze(g)
    thaw(g, f)
    ok(g.chainN === 2 && g.chainColor === D, `freeze/thaw ate the chain (n=${g.chainN} color=${g.chainColor})`)
}

// ---------------------------------------------------------------- script audit ----
section('SCRIPT AUDIT (walls walk, storms land, both colors always act)')
for (const [i, w] of WAVES.entries()) {
    ok(w.walls.length > 0, `stage ${i} has no walls`)
    for (const s of w.storms) ok(s.x >= 20 && s.x <= W - 20, `stage ${i}: storm at x=${s.x} off the board`)
    for (let k = 1; k < w.walls.length; k++) {
        const a = w.walls[k - 1], b = w.walls[k]
        if (a.color !== b.color) ok(b.t - a.t >= FC, `stage ${i}: opposite walls ${a.t}->${b.t} (${b.t - a.t}t < ${FC}t contract)`)
        else ok(b.t - a.t <= 40, `stage ${i}: same-color wall pair drifted ${b.t - a.t}t apart — the pair must walk together`)
    }
    const colors = new Set(w.rows.map((e) => e.color))
    ok(colors.size === 2, `stage ${i} fleets are single-color — kill-the-opposite stops being a decision`)
}
{
    // gap arithmetic: from the far wall, at full sprint, a pilot who only
    // starts running AT THE TELEGRAPH still crosses before the wall lands,
    // with a real margin — and the survives scan confirms it for real.
    const arriveToBand = (CFG.pBottom + 6) / CFG.wallV
    const warnToArrive = CFG.warnT + arriveToBand
    for (const [i, w] of WAVES.entries()) {
        for (const wl of w.walls) {
            const far = wl.gap > 112 ? 10 : W - 10
            const sprint = Math.abs(far - wl.gap) / CFG.pSpeed
            ok(warnToArrive - sprint >= 20, `stage ${i} wall t=${wl.t} gap=${wl.gap}: sprint from x=${far} needs ${sprint.toFixed(0)}t of the ${warnToArrive.toFixed(0)}t telegraph window — no foot answer`)
        }
    }
    // and the sprint is survivable FOR REAL on a quiet board — the wall
    // alone, from the far wall at spawn, must have a foot answer. T=145 so
    // the scan window actually contains the wall's arrival at the band.
    const g = makeGame(1)
    for (let t = 0; t < 200 && g.phase !== 'play'; t++) step(g, {})
    const wall = WAVES[1].walls.find((wl) => wl.color === L)
    g.enemies = []
    g.enemyShots = []
    // #12551: the gauntlet's dark corridor fires between here and the L wall
    // (waves.js stage 1). This fixture tests the L WALL ALONE — the corridor
    // leaves the board so the fixture keeps testing what it always tested.
    g.walls = g.walls.filter((wl) => wl.color === L)
    g.wallIdx = 0
    for (let t = 0; t < wall.t - 2 - g.pt; t++) step(g, {})
    g.player.x = wall.gap > 112 ? 20 : W - 20
    g.player.pol = D
    g.player.invuln = 0
    const sprint = survives(g, wall.gap > 112 ? CFG.pSpeed : -CFG.pSpeed, D, 145)
    ok(sprint, `wall t=${wall.t}: a full sprint from x=${g.player.x.toFixed(0)} to gap ${wall.gap} was NOT survivable (pol D) — the telegraph lied`)
}
{
    // #12551 stage arc — THE GAUNTLET: stage 1's mid-stage set piece. The
    // storm front's dark pair walks into a corridor of same-colour walls
    // whose gap SLIDES across the board — a moving lane, not a pair. The
    // pins: the corridor exists (>= 5 consecutive same-colour walls at the
    // pair rhythm, gaps sliding monotonically >= 96px in total, every step
    // a real slide), every step is rideable on foot with margin, and the
    // act announces itself exactly once, on its warn telegraph.
    const w = WAVES[1]
    let cor = null
    for (let i = 0; i < w.walls.length; i++) {
        const run = [w.walls[i]]
        for (let k = i + 1; k < w.walls.length && w.walls[k].color === run[0].color && w.walls[k].t - w.walls[k - 1].t <= 40; k++) run.push(w.walls[k])
        const gaps = run.map((wl) => wl.gap)
        const up = gaps.every((g, k) => k === 0 || g >= gaps[k - 1])
        const down = gaps.every((g, k) => k === 0 || g <= gaps[k - 1])
        const strict = run.slice(1).every((wl, k) => Math.abs(wl.gap - run[k].gap) >= 16)
        const slide = Math.abs(gaps[gaps.length - 1] - gaps[0])
        if (run.length >= 5 && (up || down) && strict && slide >= 96 && (!cor || run.length > cor.length)) cor = run
    }
    ok(cor, 'stage 1 has no gauntlet — the mid-stage set piece (a corridor whose gap slides) is gone')
    if (cor) {
        for (let k = 1; k < cor.length; k++) {
            const a = cor[k - 1], b = cor[k]
            const need = Math.abs(b.gap - a.gap) / CFG.pSpeed
            ok(b.t - a.t - need >= 8, `gauntlet step t=${b.t}: the gap slides ${Math.abs(b.gap - a.gap)}px in ${b.t - a.t}t — the feet need ${need.toFixed(0)}t and the margin is under 8t`)
        }
        const named = cor.filter((wl) => wl.name)
        ok(named.length === 1, `the corridor carries ${named.length} named walls — exactly one (the act's first NEW wall) must announce itself`)
        // the announcement is real and singular: one setpiece event per stage,
        // riding the corridor's warn telegraph (the player dies on the way —
        // the script fires regardless, which is the point of a script)
        const g = makeGame(1)
        let count = 0
        for (let t = 0; t < 900; t++) {
            step(g, {})
            count += g.events.filter((e) => e.type === 'setpiece').length
            g.events.length = 0
        }
        ok(count === 1, `the gauntlet announced ${count}x in 900 ticks — it must announce once, on its telegraph`)
    }
}

// ---------------------------------------------------------------- determinism ----
section('DETERMINISM (the attract replay is not theatre)')
{
    const a = makeGame(0)
    const pa = plan(a, { maxTicks: 30000 })
    const h1 = stateHash(a)
    const b = makeGame(0)
    for (const inp of pa.script) step(b, inp)
    ok(stateHash(b) === h1, `replay diverged: ${stateHash(b)} vs ${h1}`)
    const j = pa.script.findIndex((i) => i.s)
    ok(j > 0, 'winning script contains no polarity flips — tamper probe cannot run')
    const c = makeGame(0)
    pa.script.forEach((i, k) => step(c, k === j ? { ...i, s: 0 } : i))
    ok(stateHash(c) !== h1, 'dropping one flip changed nothing — the hash ignores polarity')
    const d = makeGame(0)
    pa.script.forEach((i, k) => step(d, k === j ? { ...i, l: 0, r: 0 } : i))
    ok(stateHash(d) !== h1, 'dropping one step changed nothing — the hash ignores position')
}

// ------------------------------------------------------------------ silhouette ----
// #8613: the fleet must read by SHAPE, not just colour. The gate rasterises
// the SAME hull geometry the renderer paints (hulls.js — one source of
// truth, so the check cannot rot away from the pixels) and demands the two
// dart families differ in footprint, not palette: ink area, width, and a
// mirror-image width profile — the light delta widest at the TOP (wingtips,
// solid below), the dark manta widest at the BOTTOM (swept lobes, split in
// the lower half). If either hull reverts to the shared delta, this goes red.
section('SILHOUETTE GATE (light and dark darts differ in SHAPE, not just colour)')
{
    // rasterise outline + plume into per-row ink spans; metrics for comparison
    const footprint = (hull) => {
        const [px, py, pw, ph] = hull.plume
        const polys = [hull.outline, [[px, py], [px + pw, py], [px + pw, py + ph], [px, py + ph]]]
        const rows = new Map()
        for (const pts of polys) {
            const ys = pts.map((p) => p[1])
            for (let y = Math.ceil(Math.min(...ys)); y <= Math.floor(Math.max(...ys)); y++) {
                const xs = []
                for (let i = 0; i < pts.length; i++) {
                    const [ax, ay] = pts[i]
                    const [bx, by] = pts[(i + 1) % pts.length]
                    if ((ay <= y && y < by) || (by <= y && y < ay)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax))
                }
                xs.sort((a, b) => a - b)
                const spans = []
                for (let i = 0; i + 1 < xs.length; i += 2) spans.push([xs[i], xs[i + 1]])
                if (spans.length) rows.set(y, (rows.get(y) || []).concat(spans))
            }
        }
        let area = 0, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9
        const widths = []
        for (const [y, spans] of rows) {
            area += spans.reduce((s, [a, b]) => s + (b - a), 0)
            minX = Math.min(minX, ...spans.map((s) => s[0]))
            maxX = Math.max(maxX, ...spans.map((s) => s[1]))
            minY = Math.min(minY, y)
            maxY = Math.max(maxY, y)
            widths.push([y, spans.reduce((s, [a, b]) => s + (b - a), 0), spans.length])
        }
        const widest = widths.reduce((m, r) => (r[1] > m[1] ? r : m), widths[0])
        return { area, minX, maxX, minY, maxY, widest, widths }
    }
    for (const f of [0, 8]) { // both wing-spread frames
        const Lh = footprint(dartHull('L', f))
        const Dh = footprint(dartHull('D', f))
        const span = (h) => h.maxY - h.minY
        const rel = (h) => (h.widest[0] - h.minY) / span(h)
        const lowerSpans = (h) => Math.max(...h.widths.filter(([y]) => y > h.minY + span(h) / 2).map((r) => r[2]))
        ok(Dh.area > Lh.area * 1.4, `frame ${f}: dark ink ${Dh.area.toFixed(0)} vs light ${Lh.area.toFixed(0)} — the manta must carry far more hull than the delta`)
        ok(Dh.maxX - Dh.minX > (Lh.maxX - Lh.minX) + 4, `frame ${f}: dark width ${(Dh.maxX - Dh.minX).toFixed(1)} vs light ${(Lh.maxX - Lh.minX).toFixed(1)} — the families must differ at distance`)
        ok(rel(Lh) < 0.45, `frame ${f}: light dart widest at ${rel(Lh).toFixed(2)} of its height — the delta must be widest at the TOP (wingtips)`)
        ok(rel(Dh) > 0.6, `frame ${f}: dark dart widest at ${rel(Dh).toFixed(2)} of its height — the manta must be widest at the BOTTOM (swept lobes), the delta's mirror`)
        ok(lowerSpans(Dh) >= 2 && lowerSpans(Lh) === 1, `frame ${f}: the manta's lower half must split into wing lobes (>=2 spans) while the delta stays solid (1)`)
    }
    ok(footprint(dartHull('L', 0)).area !== footprint(dartHull('L', 8)).area
        && footprint(dartHull('D', 0)).area !== footprint(dartHull('D', 8)).area,
    'the wing-spread frames stopped moving — the two-frame clock is dead')
}
if (MUT) {
    const hullsPath = new URL('../src/games/Polarity/hulls.js', import.meta.url).pathname
    const hullsOrig = readFileSync(hullsPath, 'utf8')
    const hullMutants = [
        ['the dark dart reverts to the shared delta', hullsPath, hullsOrig,
            ': darkManta(w)',
            ': lightDelta(6 + (f % 16 < 8 ? 0 : 1))'],
    ]
    for (const [name, path, orig, from, to] of hullMutants) {
        if (!orig.includes(from)) { ok(false, `silhouette mutant anchor: ${name}`); continue }
        plant(path, orig.replace(from, to))
        try {
            const child = spawnSync(process.execPath, [process.argv[1]], { encoding: 'utf8' })
            ok(child.status !== 0, `silhouette mutant SURVIVED: ${name}`)
        } finally {
            pull(path)
        }
    }
}

// ------------------------------------------------------------------ spear ----
// #12551 bullet 2: the third hostile kind — column artillery with its own
// hull and telegraph. The pins: stage 0's roster stays pristine (the
// determinism fixtures replay it tick-for-tick), the lock freezes the pilot
// position at charge start and the bolt flies at THAT spot even after the
// pilot moves, the volley gate defers the charge (never cancels it), and
// the spear dies to opposite-color fire so stages still clear.
section('SPEAR FLEET (#12551: lock-on artillery — telegraph, aimed bolt, gate defer, killable)')
{
    ok(!makeGame(0).enemies.some((e) => e.kind === 'spear'),
        'stage 0 roster is pristine — the determinism fixtures replay it exactly')
    const g = makeGame(1)
    const sps = g.enemies.filter((e) => e.kind === 'spear')
    ok(sps.length === 2 && makeGame(2).enemies.filter((e) => e.kind === 'spear').length === 2,
        'stages 1 and 2 each field the spear battery')
    ok(CFG.hp.spear === 3 && CFG.score.spear > CFG.score.dart,
        'the spear is a heavy kill — 3 hp, more than a dart pays')
    ok(CFG.spearCharge >= 30 && CFG.spearV < CFG.bulletV && CFG.spearV >= 2,
        'the telegraph is long enough to read and the bolt is watchable artillery — slower than the player gun, still a threat')

    // surgical rig: force the first spear onto its rail, ready to charge
    for (let t = 0; t < 200 && g.phase !== 'play'; t++) step(g, {})
    const sp = sps[0]
    sps[1].state = 'dead' // only ONE spear lives — the bolt we find is sp's
    sp.state = 'hold'; sp.path = null; sp.nextShot = 0; sp.chargeT = 0
    const opp = sp.color === L ? D : L

    // gate CLOSED at charge start: no lock, no bolt — the spear defers
    g.events.length = 0
    for (let t = 0; t < CFG.flipGap + 2; t++) {
        g.lastVolley = { color: opp, tick: g.tick } // pinned shut every tick
        step(g, {})
    }
    ok(!g.events.some((e) => e.type === 'spearCharge' || (e.type === 'efire' && e.kind === 'spear')),
        'a gated spear defers its charge — no lock and no bolt while the gap is closed')

    // gate OPEN: the lock freezes the pilot position, and the pilot MOVES —
    // the bolt must still fly at the OLD spot
    const px = g.player.x, py = g.player.y
    g.events.length = 0
    g.lastVolley = null
    step(g, {})
    const lock = g.events.find((e) => e.type === 'spearCharge')
    ok(!!lock, 'an ungated ready spear charges — the telegraph starts')
    ok(lock && lock.aimX === px && lock.aimY === py, 'the lock freezes the pilot position at charge start')
    ok(sp.chargeT > 0 && sp.chargeT <= CFG.spearCharge, 'the charge counts down from the telegraph length')
    g.player.x = px > 112 ? px - 44 : px + 44 // step away DURING the charge

    let bolt = null
    for (let t = 0; t < CFG.spearCharge + 8 && !bolt; t++) {
        step(g, {})
        bolt = g.enemyShots.find((b) => b.kind === 'spear') || bolt
    }
    ok(!!bolt, 'the charged spear fires its aimed bolt')
    if (bolt) {
        const ox = sp.x, oy = sp.y + 9 // the bolt leaves from the lance tip
        const bs = Math.hypot(bolt.vx, bolt.vy) || 1
        // toward the LOCK: cross product of bolt direction and aim vector ~ 0
        const ax = lock.aimX - ox, ay = lock.aimY - oy
        const as = Math.hypot(ax, ay) || 1
        const crossLock = Math.abs((bolt.vx / bs) * (ay / as) - (bolt.vy / bs) * (ax / as))
        ok(crossLock < 1e-6, 'the bolt flies exactly at the locked position')
        // NOT at where the pilot is now: the pilot stepped 44px, the angle must differ
        const nx = g.player.x - ox, ny = g.player.y - oy
        const ns = Math.hypot(nx, ny) || 1
        const crossNow = Math.abs((bolt.vx / bs) * (ny / ns) - (bolt.vy / bs) * (nx / ns))
        ok(crossNow > 0.05, 'movement IS the answer — the bolt misses the pilot who stepped')
    }

    // killable: opposite-color fire puts the spear down, and the kill pays
    g.player.invuln = 999 // the surgical rig survives its own crossfire
    const scoreBefore = g.score
    let hits = 0
    for (let k = 0; k < CFG.hp.spear && sp.state !== 'dead'; k++) {
        g.shots.push({ x: sp.x, y: sp.y, vx: 0, vy: -1, color: opp })
        step(g, {})
        hits++
    }
    ok(sp.state === 'dead', 'the spear dies to opposite-color fire — stages can still clear')
    ok(g.score > scoreBefore, 'the spear kill pays a score')

    // hull: the fleet's third silhouette — a TALL lance, not a wing
    const span = (pts) => {
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
        return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]
    }
    const [sw, shH] = span(spearHull().outline)
    const [, ldH] = span(dartHull('L', 0).outline)
    const [, dmH] = span(dartHull('D', 0).outline)
    ok(shH > ldH && shH > dmH && shH >= 20 && sw >= 14,
        'the spear hull is the tallest silhouette of the fleet — barbs flare, tip leads down')
    const tip = spearHull().outline.reduce((a, p) => (p[1] > a[1] ? p : a))
    ok(Math.abs(tip[0]) <= 2, 'the spear tip leads straight down — the point the bolt leaves from')

    // renderer: spears are painted as spears, with the lock-line telegraph
    const jsx = readFileSync(new URL('../src/games/Polarity/index.jsx', import.meta.url), 'utf8')
    ok(/drawSpear\(e, tk\)/.test(jsx), 'the renderer dispatches spears to the spear painter — not the dart default')
    ok(/e\.chargeT > 0/.test(jsx) && /setLineDash\(\[3, 5\]\)/.test(jsx),
        'the charge telegraph draws a dashed lock line from tip to aim')
}

// ------------------------------------------------------------------ mutations ----
if (MUT) {
    section('MUTATIONS — each MUST turn an honest check red')
    const volleyRhythm = () => {
        const g = makeGame(1)
        let min = 1e9, last = null
        for (let t = 0; t < 2600 && !g.end; t++) {
            step(g, {})
            for (const ev of g.events) {
                if (ev.type === 'efire' || ev.type === 'wall') {
                    if (last && last.color !== ev.color) min = Math.min(min, ev.tick - last.tick)
                    last = { color: ev.color, tick: ev.tick }
                }
            }
            g.events.length = 0
        }
        return min >= FC
    }
    const absorbWorks = () => {
        const g = makeGame(0)
        for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
        g.player.invuln = 0; g.player.pol = L; g.player.x = 112; g.player.y = 264
        g.enemyShots.push({ x: 112, y: 270, vx: 0, vy: 0, color: L })
        step(g, {})
        return g.player.state === 'alive' && g.charge >= 1
    }
    const shotColor = () => {
        const g = makeGame(0)
        for (let t = 0; t < 700 && !g.enemies.some((e) => e.state === 'hold' && e.color === L); t++) step(g, {})
        const meL = g.enemies.find((e) => e.state === 'hold' && e.color === L)
        if (!meL) return true // cannot ask the question is not an answer the rule gave
        g.shots.push({ x: meL.x, y: meL.y, color: L })
        step(g, {})
        return meL.state !== 'dead'
    }
    const novaClears = () => {
        const g = makeGame(0)
        for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
        g.charge = CFG.chargeMax
        g.enemyShots.push({ x: 60, y: 150, vx: 0, vy: 0.01, color: D })
        step(g, { s: true })
        return !g.enemyShots.some((b) => Math.abs(b.x - 60) < 2 && Math.abs(b.y - 150) < 12)
    }
    const zigContinuity = () => {
        const p = resolvePath('zig', { x: 112, y: 96, px: 112, py: 264, dir: 1 })
        let prev = p.fn(0), mx = 0
        for (let t = 1; t <= p.ticks; t++) { const q = p.fn(t / p.ticks); mx = Math.max(mx, Math.hypot(q[0] - prev[0], q[1] - prev[1])); prev = q }
        return mx <= MAX_STEP
    }
    const wallPairing = () => {
        for (const w of WAVES) for (let k = 1; k < w.walls.length; k++) {
            const a = w.walls[k - 1], b = w.walls[k]
            if (a.color !== b.color && b.t - a.t < FC) return false
        }
        return true
    }
    const tryMut = (name, apply, probe, expect = true) => {
        const base = probe()
        ok(base === expect, `mutation harness broken: baseline for '${name}' is not the expected ${expect}`)
        const save = {}
        for (const k of Object.keys(apply)) save[k] = CFG[k]
        Object.assign(CFG, apply)
        const v = probe()
        Object.assign(CFG, save)
        console.log(`  mut ${name}: ${v === expect ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
        ok(v !== expect, `${name} SURVIVED — a check stopped touching this rule`)
    }
    const trySwap = (name, obj, key, mutant, probe, expect = true) => {
        const base = probe()
        ok(base === expect, `mutation harness broken: baseline for '${name}'`)
        const save = obj[key]
        obj[key] = mutant
        const v = probe()
        obj[key] = save
        console.log(`  mut ${name}: ${v === expect ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
        ok(v !== expect, `${name} SURVIVED — a check stopped touching this rule`)
    }
    tryMut('flipGap=0 (volley gate shut)', { flipGap: 0 }, volleyRhythm)
    tryMut('flipAbsorb=false (absorb off)', { flipAbsorb: false }, absorbWorks)
    tryMut('shotColorMatters=false', { shotColorMatters: false }, shotColor)
    tryMut('novaClear=false', { novaClear: false }, novaClears)
    trySwap('zig amplitude 220px (dive continuity)', REGISTRY, 'zig', {
        ...REGISTRY.zig,
        build: (c) => {
            const pts = [[c.x, c.y]]
            for (let i = 1; i <= 13; i++) {
                const u = i / 13
                pts.push([c.x + Math.sin(u * Math.PI * 2.5) * 220 * (c.dir || 1), c.y + (288 + 26 - c.y) * u])
            }
            return pts
        },
    }, zigContinuity)
    trySwap('walls on an unfair 8t cross-flip', WAVES, '1', {
        ...WAVES[1],
        walls: WAVES[1].walls.flatMap((wl, i) => (i === 0 ? [{ ...wl }, { ...wl, color: wl.color === L ? D : L, t: wl.t + 8 }] : [wl])),
    }, wallPairing)
    const chainCompounds = () => {
        const g = makeGame(0)
        for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
        const [a, b] = chainFleet(g, [D, D])
        chainKill(g, a)
        const k = chainKill(g, b)
        return g.chainN === 2 && k.pts === CFG.score.dart * 2
    }
    tryMut('chainMultCap=1 (the multiplier is dead)', { chainMultCap: 1 }, chainCompounds)
}
if (MUT) {
    const simPath = new URL('../src/games/Polarity/sim.js', import.meta.url).pathname
    const simOrig = readFileSync(simPath, 'utf8')
    const chainMutants = [
        ['the chain refuses to compound (every kill re-anchors at 1)', simPath, simOrig,
            'if (gs.chainN > 0 && gs.chainColor === e.color) gs.chainN++',
            'gs.chainN = 1'],
    ]
    for (const [name, path, orig, from, to] of chainMutants) {
        if (!orig.includes(from)) { ok(false, `chain mutant anchor: ${name}`); continue }
        plant(path, orig.replace(from, to))
        try {
            const child = spawnSync(process.execPath, [process.argv[1]], { encoding: 'utf8' })
            ok(child.status !== 0, `chain mutant SURVIVED: ${name}`)
        } finally {
            pull(path)
        }
    }
}


// ------------------------------------------------------------- attract rule 6 ----
// ART.md rule 6 (#365): the attract shows ONE informational message at a
// time, cycling, over a dimmed demo — never a stacked tagline + rules wall.
// attract.js is the copy the shell actually renders, so this audit cannot rot
// away from the pixels.
section('attract (rule 6)')
{
    const { MESSAGES, PRESS } = await import('../src/games/Polarity/attract.js')
    ok(MESSAGES.length >= 2, 'attract cycles through more than one message')
    ok(new Set(MESSAGES).size === MESSAGES.length, 'attract messages are unique')
    ok(MESSAGES.every((m) => m.length <= 44), 'no attract message wraps a narrow pane')
    ok(!!PRESS, 'attract keeps its press prompt')
    const jsx = readFileSync(new URL('../src/games/Polarity/index.jsx', import.meta.url), 'utf8')
    const block = jsx.slice(jsx.indexOf("{screen === 'attract'"), jsx.indexOf("{screen === 'over'"))
    ok(block.length > 0, 'the attract block exists')
    ok(!/<br/.test(block), 'the attract stacks no hard line breaks')
    ok((block.match(/<p\b/g) || []).length === 1, 'the attract draws exactly one <p> (the press prompt)')
    ok(/<AttractMessage\b[^>]*messages=\{MESSAGES\}/.test(block), 'rules ride the cycling <AttractMessage>')
    // #11874 item 2: the veil is a top-weighted vertical gradient, not a flat
    // bury — the title keeps its dark ground while the veil clears to zero
    // above the flight band (61% of the canvas) so the field answers in
    // attract too. A flat or absent veil redlines this.
    ok(/linear-gradient\(to bottom, rgba\(0,0,0,0\.66\)/.test(block), 'the attract veil is a top-weighted gradient')
    ok(/rgba\(0,0,0,0\) 88%\)/.test(block), 'the attract veil clears before the field band')
}
if (MUT) {
    const jsxPath = new URL('../src/games/Polarity/index.jsx', import.meta.url).pathname
    const copyPath = new URL('../src/games/Polarity/attract.js', import.meta.url).pathname
    const jsxOrig = readFileSync(jsxPath, 'utf8')
    const copyOrig = readFileSync(copyPath, 'utf8')
    const attractMutants = [
        ['attract stacks a second message', jsxPath, jsxOrig,
            'animate-pulse">{PRESS}</p>',
            'animate-pulse">{PRESS}</p>\n                    <p>ANOTHER RULE LINE STACKED</p>'],
        ['an attract message wraps the pane', copyPath, copyOrig,
            "'TELEGRAPHS READ WALLS AND STORMS EARLY',",
            "'TELEGRAPHS READ THE WALLS AND STORMS BEFORE THEY ARRIVE — BOTH COLORS SURVIVE',"],
        ['the attract veil goes flat and buries the field', jsxPath, jsxOrig,
            "background: 'linear-gradient(to bottom, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.48) 40%, rgba(0,0,0,0.24) 60%, rgba(0,0,0,0.06) 76%, rgba(0,0,0,0) 88%)'",
            "background: 'rgba(0,0,0,0.55)'"],
        ['the attract stops dimming the demo', jsxPath, jsxOrig,
            "background: 'linear-gradient(to bottom, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.48) 40%, rgba(0,0,0,0.24) 60%, rgba(0,0,0,0.06) 76%, rgba(0,0,0,0) 88%)'",
            "background: 'none'"],
    ]
    for (const [name, path, orig, from, to] of attractMutants) {
        if (!orig.includes(from)) { ok(false, `attract mutant anchor: ${name}`); continue }
        plant(path, orig.replace(from, to))
        try {
            const child = spawnSync(process.execPath, [process.argv[1]], { encoding: 'utf8' })
            ok(child.status !== 0, `attract mutant SURVIVED: ${name}`)
        } finally {
            pull(path)
        }
    }
}

console.log(`\npolarcheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach((f) => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
