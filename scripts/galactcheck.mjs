// GALAGA — the harness. No browser, a few seconds. This is the gate for
// the issue's muscle ("scripted enemy behaviour trees with verifiable dive
// paths"): every path is sampled tick-by-tick offline, every LIVE move in
// a real run is measured, the behavior tree's rule order is pinned, the
// capture -> escort -> rescue -> double chain is run end to end, and the
// autopilot that IS the attract demo must clear all three stages — once
// with the real life count and once with ONE FEWER (the slack rule).
//
//   npm run galactcheck
//   npm run galactcheck -- --mutate   # re-break the load-bearing rules;
//                                     # a surviving mutant means a check
//                                     # stopped touching the code
//
// The roster cap's climb is pinned too (gap Galaga#0, #10889): the ladder
// (2 → 3 → 4), a real stage-5 sky that holds exactly three and a stage-9
// sky that fills to capMax, the Butterfly's loop at the top rung, and a
// capEvery=inf mutant that must flatten the climb.
import { makeGame, step, decide, CFG, stateHash, capFor } from '../src/games/Galaga/sim.js'
import { REGISTRY, resolvePath, MAX_STEP, W, H } from '../src/games/Galaga/paths.js'
import { plan } from '../src/games/Galaga/planner.js'
import { WAVES, colX, rowY } from '../src/games/Galaga/waves.js'
import { FONT, GLYPH_W, GLYPH_H, GAP, glyphFor, textWidth, drawText } from '../src/games/Galaga/font.js'
import { drawDamage, HIT_FLASH, woundStage } from '../src/games/Galaga/damage.js'

const MUT = process.argv.includes('--mutate')
let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

// ---------------------------------------------------------------- path audit ----
section('PATH AUDIT (every path, every tick — offline)')
{
    const ctxs = [
        { x: 112, y: 56, px: 60, py: 258, dir: 1, slot: { x: 112, y: 56 } },
        { x: 47, y: 116, px: 200, py: 258, dir: -1, slot: { x: 47, y: 116 } },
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
            if (p.end === 'anchor') ok(Math.hypot(end[0] - ctx.x, end[1] - ctx.y) < 1.5, `${name}: loop does not return to its anchor`)
            if (p.end === 'exit') ok(end[1] >= H + 16, `${name}: one-way does not exit through the bottom (ends y=${end[1].toFixed(1)})`)
            if (p.end === 'top') ok(end[1] <= -14, `${name}: does not leave through the top (ends y=${end[1].toFixed(1)})`)
            if (p.end === 'side') ok(end[0] <= -16 || end[0] >= W + 16, `${name}: fly-through does not exit the side (ends x=${end[0].toFixed(1)})`)
        }
    }
    ok(REGISTRY.beam.band && REGISTRY.beam.band[1] > REGISTRY.beam.band[0], 'beam has no open-band window')
    let threw = false
    try { resolvePath('teleport-warp', ctxs[0]) } catch { threw = true }
    ok(threw, 'resolvePath accepted an unknown path name — the rejected-skill rule is dead')
}

// ------------------------------------------- the live run + trajectory audit ----
section('THE RUN (autopilot = attract demo) + LIVE trajectory audit')
const t0 = Date.now()
const live = { maxStep: 0, teleports: 0, diveKinds: new Set(), kills: 0, deaths: 0, clears: 0, prev: new Map() }
const gs = makeGame(0)
const r = plan(gs, {
    stopWaves: 3, // one full convoy loop — the run has no win state anymore
    onFrame: (t, g, evs) => {
        for (const e of g.enemies) {
            const key = e.seq
            const b = live.prev.get(key)
            live.prev.set(key, { x: e.x, y: e.y, state: e.state, path: e.path, pt: gs.pt, epoch: gs.epoch })
            if (!b || b.state === 'wait' || b.state === 'dead' || e.state === 'wait' || e.state === 'dead') continue
            {
                const stp = Math.hypot(e.x - b.x, e.y - b.y)
                if (stp > live.maxStep) { live.maxStep = stp; if (stp > MAX_STEP) console.log('  BIGSTEP', e.kind, b.state, '->', e.state, stp.toFixed(2), b.x.toFixed(0), b.y.toFixed(0), '->', e.x.toFixed(0), e.y.toFixed(0), 'pt', b.pt, '->', gs.pt, 'ep', b.epoch, '->', gs.epoch) }
            }
            // a path handoff is legal only at off-screen ends, at the loop
            // anchor, or when the position is CONTINUOUS (carry inherits
            // the beam's exact position — 0 px of jump, so it is not a blink)
            if (e.path !== b.path && b.state !== 'hold' && b.state !== 'entry') {
                const off = (x, y) => x < -8 || x > W + 8 || y < -8 || y > H + 8
                const anchor = b.state === 'dive' && e.state === 'hold' && b.path.end === 'anchor'
                const step = Math.hypot(e.x - b.x, e.y - b.y)
                if (!off(b.x, b.y) && !off(e.x, e.y) && !anchor && step > MAX_STEP) {
                    live.teleports++
                    console.log(`  ..    on-screen handoff: ${b.state}(${b.x.toFixed(0)},${b.y.toFixed(0)}) -> ${e.state}(${e.x.toFixed(0)},${e.y.toFixed(0)})`)
                }
            }
        }
        for (const ev of evs) {
            if (ev.type === 'dive') live.diveKinds.add(ev.path)
            if (ev.type === 'kill') live.kills++
            if (ev.type === 'death') live.deaths++
            if (ev.type === 'stage') live.clears++ // a stage transition, clear or timeout
        }
    },
})
const solveMs = Date.now() - t0
ok(r.ok, `the autopilot did not fly one full convoy loop: end=${r.end} wave=${gs.wave} stage=${gs.stage}`)
ok(solveMs < 30000, `solve took ${solveMs}ms — the gate must stay seconds`)
ok(live.maxStep <= MAX_STEP, `live per-tick move ${live.maxStep.toFixed(2)} > ${MAX_STEP} — the audit budget is a contract`)
ok(live.teleports === 0, `${live.teleports} on-screen path handoffs — a bee blinking across the screen can dodge no one`)
ok(live.diveKinds.has('zig') && live.diveKinds.has('swoop') && live.diveKinds.has('loop'),
    `dive kinds used: ${[...live.diveKinds].join(',')} — every script in the library must see play`)
ok(live.kills >= 40, `only ${live.kills} kills — the hive did not really empty`)
ok(live.clears >= 3, `cleared ${live.clears} stages — one full loop of the convoy scripts is the proof`)

// ------------------------------------------------------------------ slack rule ----
section('SLACK RULE (one fewer life: still survivable)')
{
    const slack = makeGame(0)
    slack.lives = CFG.life - 1
    const rs = plan(slack, { stopWaves: 3 })
    ok(rs.ok, `ZERO SLACK — with ${CFG.life - 1} lives the solver itself cannot fly one loop; one human mistake would lose the game`)
}

// ------------------------------------------------------------- the convoy loop ----
section('THE CONVOY LOOP (the arcade never ended — #10716)')
{
    const g = makeGame(0)
    const rp = plan(g, { stopWaves: 4, maxTicks: 12000 })
    ok(rp.ok && !g.end, `the loop run ended early: end=${g.end} stage=${g.stage}`)
    ok(g.wave === 1 && g.stage === 5,
        `after four clears the loop read wave=${g.wave} stage=${g.stage} — the scripts cycle (0,1,2,0,1) while the counter climbs (1..5)`)
    ok(g.stage > WAVES.length, `stage counter ${g.stage} did not climb past the script count — the loop is still a fixed three-stage diorama`)
}

// THE HIVE GROWS helper: ride the REAL convoy path to the requested stage
// (timeout -> clear -> stage++ -> startStage, the same transitions a live
// run lives through — the sky never empties by itself, the timer ends the
// stage), then hunt the shelf (kills at the cadence floor: periodFor sits
// on diveMin, so commits land every 42 ticks against 80-88-tick paths) and
// stand in a sky that WILL shoot back. The roster cap's climb, observed.
const climb = (stage) => {
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    while (g.stage < stage) {
        g.timeLeft = 1 // the real timeout ends the stage — no cheats on the climb
        let landed = false
        for (let t = 0; t < 400; t++) {
            step(g, {})
            if (g.phase === 'play') { landed = true; break }
        }
        if (!landed) break // banner/pending never cleared — the assertions below fail loudly
    }
    g.kills = 60 // a real late run has hunted the shelf; the cadence sits at its floor
    g.beamUsed = true // isolate the roster rule: no beam, no captive, no rescue lock
    let peak = 0
    for (let t = 0; t < 2600 && !g.end && g.phase === 'play'; t++) {
        g.player.invuln = 30 // the dummy stands still; the swarm WILL shoot at it
        step(g, {})
        peak = Math.max(peak, g.enemies.filter((e) => e.state === 'dive').length)
    }
    return { peak, stage: g.stage }
}

// the circling rule, white-box: the live rotation hands turns to whichever
// tier's columns come up first, so WHO dives on a given tick is the wave's
// business — this pins the PATH the tree picks for a slot, one enemy at a
// time (the same synthetic-enemy pattern the captive pins use).
const circler = (stage, kind = 'butterfly') => {
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    g.stage = stage
    g.kills = 60
    g.beamUsed = true
    // one even-column fighter, alone in the sky: nothing else can take the turn
    g.enemies = [{ id: 'x-slot', kind, col: 4, row: 2, hp: 1, state: 'hold', x: 113, y: 116, uT: 0, path: null, fired: false, base: { x: 113, y: 116 } }]
    g.nextDiveAt = 0
    g.nextCol = 0
    return decide(g, g.enemies[0])
}

// ---------------------------------------------------------- the hive grows ----
section('THE HIVE GROWS (the roster cap climbs with the convoy counter — gap Galaga#0, #10889)')
{
    // the ladder: 2 divers through the first loop, 3 from stage 5, 4 from
    // stage 9, capped at capMax — the arcade's "attackers ... gradually
    // increased", and the first loop's feel is untouched
    ok(capFor({ stage: 1 }) === 2 && capFor({ stage: 4 }) === 2,
        `the first loop's cap is not 2: stage1=${capFor({ stage: 1 })} stage4=${capFor({ stage: 4 })}`)
    ok(capFor({ stage: 5 }) === 3 && capFor({ stage: 8 }) === 3,
        `the second rung is not 3: stage5=${capFor({ stage: 5 })} stage8=${capFor({ stage: 8 })}`)
    ok(capFor({ stage: 9 }) === CFG.capMax && capFor({ stage: 40 }) === CFG.capMax,
        `the top rung is not ${CFG.capMax}: stage9=${capFor({ stage: 9 })} stage40=${capFor({ stage: 40 })}`)

    // the climb is REAL, not a number on a wall: a hunted stage-5 sky holds
    // exactly three divers (the second rung, capped); the stage-9 sky fills
    // to capMax — the hive grows past the first loop's two, all the way up
    const r5 = climb(5)
    ok(r5.stage === 5, `the stage-5 climb landed on stage ${r5.stage}`)
    ok(r5.peak >= 3, `stage 5 peak ${r5.peak} — the second rung never materialised (cap ${capFor({ stage: 5 })})`)
    ok(r5.peak <= 3, `stage 5 peak ${r5.peak} blew past the cap of 3 — the hive overcommitted`)
    const r9 = climb(9)
    ok(r9.stage === 9, `the stage-9 climb landed on stage ${r9.stage}`)
    ok(r9.peak >= CFG.capMax, `stage 9 peak ${r9.peak} — the top rung never materialised (cap ${CFG.capMax})`)
    ok(r9.peak <= CFG.capMax, `stage 9 peak ${r9.peak} blew past capMax ${CFG.capMax}`)

    // and the top rung's extra sky is the CIRCLING pattern, not a flood:
    // the even-column Butterfly flies the loop up there, the swoop down
    // here, and the Bee keeps its swoop at every stage
    const top = circler(9)
    ok(top && top.type === 'dive' && top.path === 'loop',
        `the top rung's even-column Butterfly flew '${top && top.path}' — the circling pattern never left the boss tier`)
    const low = circler(5)
    ok(low && low.type === 'dive' && low.path === 'swoop',
        `stage 5's even-column Butterfly flew '${low && low.path}' — the swoop came back before the top rung`)
    const bee = circler(10, 'bee')
    ok(bee && bee.type === 'dive' && bee.path === 'swoop',
        `the stage-10 Bee flew '${bee && bee.path}' — the circling rule leaked out of the Butterfly tier`)
}

// ------------------------------------------------------------- behavior tree pins ----
section('BEHAVIOR TREE (rule order is the law)')
{
    // a captive exists => nobody else dives; the captive takes the sky
    const g2 = makeGame(1)
    for (let t = 0; t < 400 && g2.phase !== 'play'; t++) step(g2, {})
    g2.enemies.push({ id: 'x-cap', kind: 'captive', col: 3, row: 3, aboard: true, hp: 1, state: 'hold', x: 103, y: 134, uT: 0, path: resolvePath('entryBeeL', { x: 103, y: 134, dir: 1 }), fired: false })
    g2.enemies.push({ id: 'x-bee', kind: 'bee', col: 1, row: 2, hp: 1, state: 'hold', x: 67, y: 108, uT: 0, path: resolvePath('entryBeeL', { x: 67, y: 108, dir: 1 }), fired: false })
    const captiveDive = (() => {
        for (let k = 1; k <= CFG.escortPeriod * 2; k++) {
            const act = decide(g2, g2.enemies[g2.enemies.length - 2])
            if (act) return act
            g2.pt++
        }
        return null
    })()
    ok(captiveDive && captiveDive.type === 'dive', 'the captive never committed to a dive — rescue window never opens')
    const beeLocked = g2.enemies[g2.enemies.length - 1]
    let anyBeeDived = false
    for (let k = 0; k < CFG.escortPeriod * 4 && CFG.diveMin < 1e8; k++) { g2.pt++; if (decide(g2, beeLocked)) { anyBeeDived = true; break } }
    ok(!anyBeeDived, 'a formation bee dove while a captive held the stage — Rule 1 priority is dead')

    // the hive never overcommits: the peak stays within the CURRENT stage's
    // cap (this dummy run lives in the first-loop era, where the cap is 2;
    // the cap only climbs from stage 5 — pinned in THE HIVE GROWS below)
    const g3 = makeGame(1)
    let peak = 0
    for (let t = 0; t < 3000 && !g3.end && g3.phase !== 'banner'; t++) step(g3, {})
    g3.pt = 0
    for (let t = 0; t < 6000; t++) {
        step(g3, {})
        peak = Math.max(peak, g3.enemies.filter((e) => e.state === 'dive').length)
        if (g3.end) break
    }
    ok(peak <= capFor(g3), `peak ${peak} simultaneous divers at stage ${g3.stage} — the hive overcommitted (cap is ${capFor(g3)})`)

    // the tractor beam: fires, carries, and never a second time per stage
    const g4 = makeGame(1)
    let beams = 0, captured = false
    g4.player.y = 250
    for (let t = 0; t < 2600 && !captured && !g4.end; t++) {
        g4.player.invuln = 30 // the dummy stands still; the swarm WILL shoot at it
        const bl = g4.enemies.find((e) => e.state === 'beam')
        if (bl && bl.bandX) g4.player.x = bl.bandX
        if (bl && !bl.bandX) g4.player.x = 112
        step(g4, {})
        beams = g4.events.filter((e) => e.type === 'beam').length
        captured = g4.events.some((e) => e.type === 'captured')
    }
    ok(captured, 'standing inside the band for a whole stage never got the player captured')
    ok(beams === 1, `the beam fired ${beams} times in one stage — once per stage is the rule`)
    const g4b = makeGame(1)
    g4b.player.y = 250
    let captured2 = false
    for (let t = 0; t < 2600 && !captured2 && !g4b.end; t++) {
        g4b.player.invuln = 30
        const bl = g4b.enemies.find((e) => e.state === 'beam')
        if (bl && bl.bandX) g4b.player.x = bl.bandX
        step(g4b, {})
        captured2 = g4b.events.some((e) => e.type === 'captured')
        if (captured2) {
            g4b.events.length = 0
            for (let u = 0; u < 900; u++) {
                if (g4b.pending) break // the stage ended — a NEW stage may beam, that is not "a second beam"
                step(g4b, {})
                const again = g4b.enemies.some((e) => e.state === 'beam' && e.bandX && (!g4b.cap || g4b.cap.id !== e.id))
                if (again) { ok(false, 'a second tractor beam ran inside the capture stage'); break }
            }
            ok(true, 'no second tractor beam inside the capture stage (once per stage holds)')
        }
    }
    ok(captured2, 'second capture run never fired (setup)')
}

// ------------------------------------------------ capture -> rescue -> DOUBLE chain ----
section('CAPTURE / RESCUE CHAIN (the bonus, end to end)')
{
    const g5 = makeGame(1)
    g5.lives = 3
    let cap = false
    for (let t = 0; t < 3000 && !cap; t++) {
        g5.player.invuln = 30
        const bl = g5.enemies.find((e) => e.state === 'beam')
        if (bl && bl.bandX) g5.player.x = bl.bandX
        step(g5, {})
        cap = g5.events.some((e) => e.type === 'captured')
    }
    ok(cap && g5.lives === 2, `captured: lives=${g5.lives} (a capture costs exactly one fighter)`)
    // next stage carries a captive (carry ride + pending + banner first)
    for (let t = 0; t < 500; t++) { g5.player.invuln = 30; step(g5, {}) }
    const captive = g5.enemies.find((e) => e.kind === 'captive')
    ok(!!captive && captive.aboard, 'the stage after a capture has no captive aboard — the fighter was not taken')
    // THE CAPTOR PAIR (Namco 1981, #10768): the captive's dive pulls its Boss
    // Galaga down with it; shooting the BOSS mid-dive is the rescue. Put the
    // pair straight into its dive, shoot the boss down, catch the freed one.
    const boss = g5.enemies.find((e) => e.id === captive.captor)
    ok(!!boss && boss.holds && boss.holds.includes(captive.id),
        'the aboard captive has no captor boss — the pair was never built')
    captive.state = 'hold'
    if (boss) boss.state = 'hold'
    const divePair = () => {
        const pair = [[captive, 'zig'], [boss, boss && (boss.col % 2 ? 'zig' : 'loop')]].filter(([en]) => en)
        for (const [en, path] of pair) {
            if (en.state === 'hold') {
                en.state = 'dive'
                en.path = resolvePath(path, { x: en.x, y: en.y, px: 112, py: 258, dir: 1 })
                en.uT = 0
                en.fired = true
            }
        }
    }
    let loose = false, rescued = false
    for (let t = 0; t < 3000 && !rescued; t++) {
        g5.player.invuln = 30
        divePair()
        const targetX = g5.fallers.length ? g5.fallers[0].x : (boss ? boss.x : captive.x)
        g5.player.x = targetX
        // fire at the boss only when the captive is NOT in the bullet's lane —
        // a stray hit on your own captive is the loss, not the rescue
        const clear = !boss || Math.abs(captive.x - targetX) > 12
        const wantFire = !g5.fallers.length && !!boss && boss.state === 'dive' && Math.abs(targetX - boss.x) < 6 && clear
        step(g5, { f: wantFire && g5.shots.length < 2 ? 1 : 0 })
        loose = loose || g5.events.some((e) => e.type === 'fighterloose')
        rescued = g5.events.some((e) => e.type === 'rescued')
    }
    ok(loose, 'the captor boss never died to gunfire in its dive (setup or hitboxes broken)')
    ok(rescued, 'the falling fighter was never caught')
    ok(g5.double, 'a rescued fighter did not DOUBLE the player — the bonus is theatre')
    ok(g5.lives === 3, `lives after rescue ${g5.lives} (capture costs one, rescue pays one back)`)
    // friendly fire: your own bullet flying UP past it kills your own fighter
    const g6 = makeGame(1)
    for (let t = 0; t < 200 && g6.phase !== 'play'; t++) step(g6, {})
    g6.fallers.push({ x: 112, y: 150, vy: 1.3 })
    g6.shots.push({ x: 112, y: 168 })
    for (let t = 0; t < 10 && g6.fallers.length; t++) step(g6, {})
    ok(g6.events.some((e) => e.type === 'lostfighter'), 'a bullet passed through the falling fighter without killing it — friendly fire is off')
    // THE LOSS (Namco 1981): shooting your own captive pays the flat price
    // and drops NO pod — the fighter is gone, the rescue was never yours.
    const shootCaptive = (diving) => {
        const g = makeGame(1)
        for (let t = 0; t < 200 && g.phase !== 'play'; t++) step(g, {})
        const cap = { id: 'x-loss', kind: 'captive', col: 3, row: 3, aboard: true, hp: 1, state: diving ? 'dive' : 'hold', x: colX(3), y: rowY(3), uT: 0, path: resolvePath(diving ? 'zig' : 'entryBeeL', { x: colX(3), y: rowY(3), px: 112, py: 258, dir: 1 }), fired: true }
        g.enemies.push(cap)
        g.score = 0
        g.shots.push({ x: colX(3), y: rowY(3) + 14 })
        for (let t = 0; t < 40 && cap.state !== 'dead'; t++) step(g, {})
        return { state: cap.state, score: g.score, loose: g.events.some((e) => e.type === 'fighterloose'), fallers: g.fallers.length }
    }
    const lossHold = shootCaptive(false)
    ok(lossHold.state === 'dead' && lossHold.score === CFG.score.captive && !lossHold.loose && !lossHold.fallers,
        `shooting the captive in hold paid ${lossHold.score} and dropped ${lossHold.fallers} pod(s) — expected the flat ${CFG.score.captive} and nothing`)
    const lossDive = shootCaptive(true)
    ok(lossDive.state === 'dead' && lossDive.score === CFG.score.captiveDive && !lossDive.loose && !lossDive.fallers,
        `shooting the captive in its dive paid ${lossDive.score} and dropped ${lossDive.fallers} pod(s) — expected the flat ${CFG.score.captiveDive} and nothing`)
    // NO RESCUE OUTSIDE THE DIVE WINDOW: a boss shot down in formation frees nothing
    const g9 = makeGame(1)
    for (let t = 0; t < 200 && g9.phase !== 'play'; t++) step(g9, {})
    g9.enemies = [
        { id: 'x-boss9', kind: 'boss', col: 6, row: 1, hp: 2, state: 'hold', x: colX(6), y: rowY(1), uT: 0, path: resolvePath('entryBossL', { x: colX(6), y: rowY(1), dir: 1 }), fired: false, holds: ['x-cap9'] },
        { id: 'x-cap9', kind: 'captive', col: 3, row: 3, aboard: true, hp: 1, state: 'hold', x: colX(3), y: rowY(3), uT: 0, path: resolvePath('entryBeeR', { x: colX(3), y: rowY(3), dir: 1 }), fired: false, captor: 'x-boss9' },
    ]
    g9.pt = 30 // the captive's escort timer (col 3 → pt 91) stays outside the probe window
    g9.nextDiveAt = 1e9 // freeze the roster: the probe is about the kill, not the tree
    g9.shots.push({ x: colX(6), y: rowY(1) + 40 }, { x: colX(6), y: rowY(1) + 52 })
    for (let t = 0; t < 40 && g9.enemies[0].state !== 'dead'; t++) step(g9, {})
    ok(g9.enemies[0].state === 'dead' && g9.enemies[1].state === 'hold'
        && !g9.events.some((e) => e.type === 'fighterloose') && !g9.fallers.length,
        'a Boss Galaga shot down in FORMATION freed its captive — the rescue window is the dive, not the kill')
    // THE ESCORT LADDER, in the real chain: the captor boss shot mid-dive
    // (Namco 1981, #10768 item 3) pays the escort rung — 1,600, not the
    // plain 400 and never the old 450.
    const escortKill = g5.events.find((e) => e.type === 'kill' && e.id === boss.id)
    ok(escortKill && escortKill.pts === 1600,
        `the captor boss shot mid-dive paid ${escortKill ? escortKill.pts : 'nothing'} — expected the escort ladder's 1,600`)
}

// ---------------------------------------------------------------- the pair ----
section('THE PAIR (the double is TWO fighters — Namco 1981, #12909)')
{
    const g = makeGame(1)
    for (let t = 0; t < 200 && g.phase !== 'play'; t++) step(g, {})
    g.nextDiveAt = 1e9 // freeze the roster: the probe is about the pair, not the tree
    g.double = true
    g.player.x = CFG.pStartX
    g.player.cool = 0
    g.shots = []
    step(g, { f: 1 })
    ok(g.shots.length === 2 && g.shots[0].y === g.shots[1].y,
        `the pair's volley left ${g.shots.length} shot(s) — expected two, one per hull`)
    ok(g.shots[0].x === CFG.pStartX - CFG.pairOff && g.shots[1].x === CFG.pStartX + CFG.pairOff,
        `the volley ran at x ${g.shots.map((s) => s.x).join('/')} — expected the hull centres side by side, never one stacked column`)
    // the single fighter still fires one shot from its own nose — the dock is earned
    const s1 = makeGame(1)
    for (let t = 0; t < 200 && s1.phase !== 'play'; t++) step(s1, {})
    s1.nextDiveAt = 1e9
    s1.player.cool = 0
    s1.shots = []
    step(s1, { f: 1 })
    ok(s1.shots.length === 1 && s1.shots[0].x === CFG.pStartX && !s1.double,
        'the single fighter fired a pair volley — the dock is earned, never free')
    // the cap is exact: 3 in flight + a pair would be 5, past the 4 — no fire
    g.shots = [{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 30, y: 10 }]
    g.player.cool = 0
    step(g, { f: 1 })
    ok(g.shots.length === 3, `the pair fired past the cap of ${CFG.doubleShots} — ${g.shots.length} in flight`)
    // TWO HITBOXES: a shot down the middle misses both hulls — the width is the trade
    g.player.invuln = 0
    g.enemyShots = [{ x: CFG.pStartX, y: g.player.y - 2, vx: 0, vy: 2 }]
    const lives0 = g.lives
    step(g, {})
    ok(g.lives === lives0 && g.player.state === 'alive' && g.double,
        'a shot between the hulls hit one — the pair has two hitboxes, and the gap between them is cover')
    // THE PAIR'S LAW: a hit costs ONE SHIP, not a life
    g.enemyShots = [{ x: CFG.pStartX - CFG.pairOff, y: g.player.y - 2, vx: 0, vy: 2 }]
    step(g, {})
    ok(g.lives === lives0, `a hit on the pair cost a life (${g.lives}) — the rescued hull was never a reserve`)
    ok(!g.double && g.player.state === 'alive', 'the struck hull did not leave a surviving single fighter carrying on')
    ok(g.player.x === CFG.pStartX + CFG.pairOff,
        `the survivor resumed at x=${g.player.x} — expected its own hull's x (${CFG.pStartX + CFG.pairOff})`)
    ok(g.events.some((e) => e.type === 'pairlost'), 'the pair lost a hull without a pairlost event — the blow was silent')
    ok(g.enemyShots.length === 0, 'the sky did not clear after the hull was lost')
    ok(g.player.invuln >= 40, `the survivor got ${g.player.invuln} ticks of grace — a breath, so one dive cannot eat both hulls`)
}

// ------------------------------------------------------------- score table ----
// The arcade's ladder reads true (Namco 1981, #10768 item 3): the Butterfly
// (Ulysses) tier pays 80/160; the mid-tier boss pays 150 in hold, 400 in its
// dive — and 800/1,600 while it still holds a LIVE captive (the escort
// ladder). The values are the spec, so the check pins them, not whatever CFG
// happens to say. One synthetic scene proves every rung: a frozen stage, one
// probe victim in a lane nothing else flies, real bullets, real killEnemy.
const shootSpec = (spec, dive) => {
    const { holds, ...rest } = spec
    const g = makeGame(1)
    for (let t = 0; t < 200 && g.phase !== 'play'; t++) step(g, {})
    const e = { id: 'x-probe', ...rest, hp: rest.hp ?? 1, state: dive ? 'dive' : 'hold', x: colX(rest.col), y: rowY(rest.row), uT: 0, fired: true }
    e.path = resolvePath(dive ? 'zig' : 'entryBeeL', { x: e.x, y: e.y, px: 112, py: 258, dir: 1 })
    // a near-static dive: path ticks stretched, so the rung is about the
    // kill, not about where the path happens to fly that tick
    if (dive) e.path = { ...e.path, ticks: 1e6 }
    if (holds) {
        const cap = {
            id: 'x-probecap', kind: 'captive', col: 3, row: 3, aboard: true, hp: 1,
            state: holds === 'gone' ? 'gone' : 'hold', x: colX(3), y: rowY(3), uT: 0,
            path: resolvePath('entryBeeR', { x: colX(3), y: rowY(3), dir: 1 }), fired: false,
        }
        g.enemies.push(cap)
        e.holds = ['x-probecap']
    }
    g.enemies.push(e)
    g.pt = 30 // outside every timer the frozen roster could trip
    g.nextDiveAt = 1e9 // freeze the roster: the probe is about the kill, not the tree
    g.score = 0
    for (let t = 0; t < 60 && e.state !== 'dead'; t++) {
        g.player.invuln = 30
        if (g.shots.length < 2) g.shots.push({ x: e.x, y: e.y + 12 })
        step(g, {})
    }
    return { pts: g.score, state: e.state }
}

section('SCORE TABLE — the arcade ladder reads true (#10768)')
{
    ok(WAVES[1].rows.some((r) => r.kind === 'butterfly') && WAVES[2].rows.some((r) => r.kind === 'butterfly'),
        'no Butterfly (Ulysses) tier in the boss scripts — the roster gap is still ours')
    const bh = shootSpec({ kind: 'butterfly', col: 7, row: 2 }, false)
    ok(bh.state === 'dead' && bh.pts === 80, `a butterfly shot in formation paid ${bh.pts} — expected the arcade's 80`)
    const bd = shootSpec({ kind: 'butterfly', col: 7, row: 2 }, true)
    ok(bd.state === 'dead' && bd.pts === 160, `a butterfly shot mid-dive paid ${bd.pts} — expected the arcade's 160`)
    const ph = shootSpec({ kind: 'boss', col: 7, row: 1, hp: 2 }, false)
    ok(ph.state === 'dead' && ph.pts === 150, `a plain boss shot in formation paid ${ph.pts} — expected the arcade's 150`)
    const pd = shootSpec({ kind: 'boss', col: 7, row: 1, hp: 2 }, true)
    ok(pd.state === 'dead' && pd.pts === 400, `a plain boss shot mid-dive paid ${pd.pts} — expected the arcade's 400`)
    const eh = shootSpec({ kind: 'boss', col: 7, row: 1, hp: 2, holds: ['x-probecap'] }, false)
    ok(eh.state === 'dead' && eh.pts === 800, `an escort boss shot in formation paid ${eh.pts} — expected the escort rung's 800`)
    const ed = shootSpec({ kind: 'boss', col: 7, row: 1, hp: 2, holds: ['x-probecap'] }, true)
    ok(ed.state === 'dead' && ed.pts === 1600, `an escort boss shot mid-dive paid ${ed.pts} — expected the escort rung's 1,600`)
    const fg = shootSpec({ kind: 'boss', col: 7, row: 1, hp: 2, holds: 'gone' }, false)
    ok(fg.state === 'dead' && fg.pts === 150, `a boss whose captive is already gone paid ${fg.pts} — expected the plain 150`)
}

// ------------------------------------------------------------- the transform ----
// The stage 4+ pulse (Namco 1981, #10768 item 2): from stage 4 the hive pulses
// its front-line bees out of formation into the three-ship bonus set — once per
// stage, at the first tick past the pt-300 gate where the trio is all holding.
// The set order is left-to-right scorpion / stingray / galaxian on flat rungs
// (1,000 / 2,000 / 3,000 — the issue gives one number per ship, so the house's
// additive dive bonus does NOT apply), the galaxian tier arrives armored (hp 2),
// and a Challenging Stage carries no formation: neither pulses. The values are
// the spec, so the check pins them, not whatever CFG happens to say.
const SET_KINDS = ['scorpion', 'stingray', 'galaxian']
const transformRun = (target, watch = 800) => {
    // Force-clear stages up to `target`, then watch for the pulse on it.
    // `watch` bounds the pulse wait — a challenge stage never transforms, so
    // its probe passes a short watch (the stage clock runs out at 900).
    const g = makeGame(0)
    for (let t = 0; t < 300 && g.phase !== 'play'; t++) step(g, {})
    for (let s = g.stage; s < target && !g.end; s++) {
        g.player.invuln = 1e9
        for (const e of g.enemies) if (e.state !== 'dead' && e.state !== 'gone') e.state = 'dead'
        for (let t = 0; t < 140; t++) { g.player.invuln = 1e9; step(g, {}) }
    }
    let pulseEv = null
    let ptAtPulse = -1
    const transforms = []
    for (let i = 0; i < watch && transforms.length < 3; i++) {
        g.player.invuln = 1e9
        const n = g.events.length
        step(g, {})
        for (const e of g.events.slice(n)) {
            if (e.type === 'transformpulse' && !pulseEv) { pulseEv = e; ptAtPulse = g.pt }
            if (e.type === 'transform') transforms.push(e)
        }
        if (pulseEv && transforms.length === 3) break
    }
    return { g, pulseEv, ptAtPulse, transforms }
}
const landSet = (g) => {
    // the pulse is 84 ticks out-and-home, then the rejoin flies it back to the
    // slot — 269 ticks door to door, so the wait is generous and breaks on hold
    for (let i = 0; i < 400; i++) {
        g.player.invuln = 1e9
        step(g, {})
        const ships = g.enemies.filter((e) => SET_KINDS.includes(e.kind))
        if (ships.length === 3 && ships.every((e) => e.state === 'hold')) break
    }
    return g.enemies.filter((e) => SET_KINDS.includes(e.kind))
}
const transformRungs = () => {
    const run = transformRun(4)
    const ships = landSet(run.g)
    run.g.nextDiveAt = 1e9 // freeze the roster: the probe is about the rungs, not the tree
    const hp = Object.fromEntries(ships.map((e) => [e.kind, e.hp]))
    const scoreOf = (kind) => {
        const e = ships.find((en) => en.kind === kind && en.state !== 'dead' && en.state !== 'gone')
        if (!e) return 'missing'
        for (let s = 0; s < 3; s++) {
            run.g.shots.push({ x: e.x, y: e.y + 4 })
            for (let i = 0; i < 8; i++) {
                run.g.player.invuln = 1e9
                step(run.g, {})
                const k = run.g.events.find((ev) => ev.type === 'kill' && ev.id === e.id)
                run.g.events.length = 0
                if (k) return k.pts
            }
            if (e.state === 'dead' || e.state === 'gone') return 'no-pts'
        }
        return 'no-kill'
    }
    return { hp, scorpion: scoreOf('scorpion'), stingray: scoreOf('stingray'), galaxian: scoreOf('galaxian') }
}

section('THE TRANSFORM (stage 4+ pulse — #10768 item 2)')
{
    // below the gate: stage 1 never pulses, however far pt climbs
    const g1 = makeGame(0)
    let early = false
    for (let i = 0; i < 500 && !early; i++) {
        g1.player.invuln = 1e9
        step(g1, {})
        early = g1.events.some((e) => e.type === 'transformpulse')
        g1.events.length = 0
    }
    ok(!early && g1.stage === 1, `stage 1 pulsed (early=${early}, stage=${g1.stage}) — the pulse is a stage-4+ rule`)

    const run = transformRun(4)
    ok(!!run.pulseEv, 'the pulse never fired on stage 4 past the pt gate')
    ok(run.ptAtPulse >= 300, `the pulse fired at pt ${run.ptAtPulse} — the gate is the first tick past 300`)
    ok(run.transforms.length === 3, `${run.transforms.length} ships transformed — expected the three-ship set`)
    ok(run.transforms.map((t) => t.kind).join(',') === 'scorpion,stingray,galaxian',
        `set order left-to-right: ${run.transforms.map((t) => t.kind).join(',')} — expected scorpion,stingray,galaxian`)

    // the trio seats its own row in hold; hp is re-read at the swap (galaxian armored)
    const ships = landSet(run.g)
    ok(ships.length === 3 && ships.every((e) => e.row === 0 && [3, 4, 5].includes(e.col) && e.state === 'hold'),
        `trio not seated row 0 cols 3-5 in hold: ${ships.map((e) => `${e.kind}@${e.col},${e.state}`).join(' ') || 'none'}`)
    const hpOf = (k) => (ships.find((e) => e.kind === k) || {}).hp
    ok(hpOf('scorpion') === 1 && hpOf('stingray') === 1 && hpOf('galaxian') === 2,
        `hp after the swap: scorpion ${hpOf('scorpion')} / stingray ${hpOf('stingray')} / galaxian ${hpOf('galaxian')} — expected 1/1/2 (the galaxian arrives armored)`)

    // one pulse per stage
    run.g.events.length = 0
    let pulse2 = 0
    for (let i = 0; i < 300; i++) {
        run.g.player.invuln = 1e9
        step(run.g, {})
        pulse2 += run.g.events.filter((e) => e.type === 'transformpulse').length
        run.g.events.length = 0
    }
    ok(pulse2 === 0, `a second pulse fired on the same stage (${pulse2}) — once per stage is the rule`)

    // the rungs pay flat in hold — 1,000 / 2,000 / 3,000, and no dive rung on top
    const t = transformRungs()
    ok(t.scorpion === 1000, `the scorpion paid ${t.scorpion} — expected the set's flat 1,000`)
    ok(t.stingray === 2000, `the stingray paid ${t.stingray} — expected the set's flat 2,000`)
    ok(t.galaxian === 3000, `the galaxian paid ${t.galaxian} — expected the set's flat 3,000`)

    // a Challenging Stage carries no formation: stage 7 never pulses. The watch
    // is short — a challenge stage never transforms, and its clock runs out at
    // 900, so a long wait would age the stage out and prove nothing.
    const run7 = transformRun(7, 500)
    ok(run7.g.stage === 7 && run7.g.challenge && !run7.pulseEv,
        `stage ${run7.g.stage} (challenging=${run7.g.challenge}) pulsed=${!!run7.pulseEv} — a challenge stage carries no formation`)
}

// ------------------------------------------------------------- bonus ships ----
// The arcade's threshold rule (Namco 1981, #10761): an extra fighter at
// 20,000 points, then one every 70,000 more (the middle of the documented
// 60k–80k dip-switch range). The probe crosses those ABSOLUTE thresholds
// with a real rescue payout (+2,000) — the values are the spec, so the
// check pins them, not whatever CFG happens to say.
const bonusChain = () => {
    const g = makeGame(0)
    for (let t = 0; t < 200 && g.phase !== 'play'; t++) step(g, {})
    let awards = 0
    const cross = (to) => {
        g.score = to
        g.player.invuln = 1e9 // the probe's player is a standing dummy
        g.fallers.push({ x: g.player.x, y: g.player.y - 50, vy: 1.3 })
        for (let t = 0; t < 120; t++) {
            const ev = g.events.length
            step(g, {})
            awards += g.events.slice(ev).filter((e) => e.type === 'bonusShip').length
            if (!g.fallers.length && awards) break
        }
    }
    cross(19900) // +2,000 rescue -> 21,900 >= 20,000: the first award
    cross(89900) // +2,000 -> 91,900 >= 90,000: the second award
    return { awards, lives: g.lives, nextBonus: g.nextBonus }
}
section('BONUS SHIPS (the arcade threshold rule — #10761)')
{
    ok(CFG.bonusFirst === 20000 && CFG.bonusEvery === 70000,
        `CFG bonus thresholds are ${CFG.bonusFirst}/${CFG.bonusEvery} — the arcade's 20,000 then 70,000 is the spec`)
    const b = bonusChain()
    ok(b.awards === 2, `the threshold chain paid ${b.awards} bonus fighters across two crossings — expected 2 (20,000 and 90,000)`)
    ok(b.lives === CFG.life + 2, `lives after two awards: ${b.lives} — expected ${CFG.life + 2}`)
    ok(b.nextBonus === 160000, `nextBonus after two awards: ${b.nextBonus} — expected 160,000 (20,000 + 2 x 70,000)`)
    // below the first threshold, nothing is awarded
    const g2 = makeGame(0)
    let below = false
    for (let t = 0; t < 300; t++) {
        step(g2, {})
        if (g2.events.some((e) => e.type === 'bonusShip')) below = true
        g2.events.length = 0
    }
    ok(!below && g2.score < CFG.bonusFirst, `a bonus ship was awarded below ${CFG.bonusFirst} (score ${g2.score}) — the rule fires on nothing`)
}

// ------------------------------------------------------------ determinism ----
section('DETERMINISM (the attract replay is not theatre)')
{
    const a = makeGame(0)
    const pa = plan(a, { stopWaves: 3 })
    const h1 = stateHash(a)
    const b = makeGame(0)
    for (const inp of pa.script) step(b, inp)
    ok(stateHash(b) === h1, `replay diverged: ${stateHash(b)} vs ${h1}`)
    const j = pa.script.findIndex((i) => i.f)
    ok(j > 0, 'winning script contains no fire — tamper probe cannot run')
    // Drop EVERY fire, not just one: on the tightened grid an early fire can
    // legitimately miss and the sim converge, so a single-drop tamper proves
    // nothing — but zero fire leaves the hive standing, and the hash must
    // notice (kills, score, wave and phase all move).
    const c = makeGame(0)
    pa.script.forEach((i) => step(c, { ...i, f: 0 }))
    ok(stateHash(c) !== h1, "dropping every fire changed nothing — the replay's bullets are theatre")
}

// ------------------------------------------------------------- the HUD font ----
section('HUD FONT (the banner reads are code, not DOM — #5912)')
{
    // Every glyph is a full 7-row, 5-bit face; a ragged row would tear the banner.
    const ragged = Object.entries(FONT).filter(([, rows]) =>
        rows.length !== GLYPH_H || rows.some((r) => !Number.isInteger(r) || r < 0 || r > (1 << GLYPH_W) - 1))
    ok(ragged.length === 0, `${ragged.length} glyph(s) are not ${GLYPH_H} rows of ${GLYPH_W} bits: ${ragged.map(([c]) => JSON.stringify(c)).join(' ')}`)
    // A blank face (anything but space) draws nothing where the HUD expects a read.
    const blanks = Object.entries(FONT).filter(([ch, rows]) => ch !== ' ' && rows.every((r) => r === 0))
    ok(blanks.length === 0, `blank glyphs: ${blanks.map(([c]) => JSON.stringify(c)).join(' ') || 'none'}`)
    // Coverage: the full face, and every string the in-canvas HUD draws.
    const missing = [...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ/ !'].filter((ch) => !FONT[ch])
    ok(missing.length === 0, `font is missing glyphs: ${missing.map((c) => JSON.stringify(c)).join(' ')}`)
    for (const s of ['1UP', 'HIGH SCORE', 'STAGE', 'X2', 'BONUS!']) {
        const miss = [...s].filter((ch) => !FONT[ch])
        ok(miss.length === 0, `HUD string '${s}' has no glyph for ${miss.map((c) => JSON.stringify(c)).join(' ')}`)
    }
    ok(glyphFor('★') === null && glyphFor('?') === null, 'glyphFor invented a shape for a character the face does not have')
    ok(textWidth('') === 0, `textWidth('') is ${textWidth('')}, expected 0`)
    ok(textWidth('AB') === 2 * (GLYPH_W + GAP) - GAP, `textWidth('AB') is ${textWidth('AB')}, expected ${2 * (GLYPH_W + GAP) - GAP} (two glyphs, one gap)`)
    // drawText: unknown characters advance without throwing; runs stay inside the box.
    const rects = []
    const stub = { fillStyle: '', fillRect: (x, y, w, h) => rects.push([x, y, w, h]) }
    let threw = false
    try { drawText(stub, 'A★B', 10, 3, '#ffffff') } catch { threw = true }
    ok(!threw, 'drawText threw on an unknown character — one missing glyph must not take the frame down')
    ok(rects.length > 0, 'drawText painted nothing for a known string')
    const boxW = textWidth('A★B')
    const escaped = rects.filter(([x, y, w, h]) => x < 10 || y < 3 || x + w > 10 + boxW || y + h > 3 + GLYPH_H)
    ok(escaped.length === 0, `${escaped.length} fillRect(s) escaped the drawText box (10,3 ${boxW}x${GLYPH_H})`)
}

// -------------------------------------------------- armor damage feedback ----
// #12911: the arcade's "armored ships need two hits" rule was hidden — the sim
// raised `hit` and nothing answered it. Two pins: the SIM side (a non-lethal
// hit raises the event and leaves the hull alive one hit poorer — the probe
// is built at the LIVE CFG.hp, so an hp mutant flattens the rule with it) and
// the PAINT side (the wound state answers with pixels: integer fillRects in
// colors the family already owns — palette law: the boss tier stays
// blue-family, no green→blue, no bee-gold, no butterfly-jade).
const bossHitProbe = () => {
    const g = makeGame(1)
    for (let t = 0; t < 200 && g.phase !== 'play'; t++) step(g, {})
    const e = { id: 'x-hitprobe', kind: 'boss', col: 7, row: 1, hp: CFG.hp.boss, state: 'hold', x: colX(7), y: rowY(1), uT: 0, fired: true }
    e.path = resolvePath('entryBeeL', { x: e.x, y: e.y, px: 112, py: 258, dir: 1 })
    g.enemies.push(e)
    g.pt = 30 // outside every timer the frozen roster could trip
    g.nextDiveAt = 1e9 // freeze the roster: the probe is about the hit rule
    g.score = 0
    for (let t = 0; t < 60; t++) {
        g.player.invuln = 30
        if (g.shots.length < 2) g.shots.push({ x: e.x, y: e.y + 12 })
        step(g, {})
        // stop at the FIRST answer — the probe is about the hit rule, not the
        // kill (shootSpec's until-dead loop would shoot straight past it)
        if (g.events.some((ev) => ev.type === 'hit' && ev.id === 'x-hitprobe')) break
        if (e.state === 'dead') break
    }
    const hit = g.events.find((ev) => ev.type === 'hit' && ev.id === 'x-hitprobe')
    return !!hit && e.hp === CFG.hp.boss - 1 && e.state !== 'dead'
}
{
    ok(bossHitProbe(), 'a non-lethal hit on the boss raised no hit event (or the boss died to it) — the armor rule is hidden from the sim')
    ok(woundStage('boss', 1) === 1 && woundStage('flag', 1) === 3 && woundStage('galaxian', 1) === 1 && woundStage('flag', 4) === 0 && woundStage('bee', 1) === 0,
        `woundStage miscounts hits taken (boss hp1 ${woundStage('boss', 1)}, flag hp1 ${woundStage('flag', 1)}, galaxian hp1 ${woundStage('galaxian', 1)}, flag hp4 ${woundStage('flag', 4)}, bee hp1 ${woundStage('bee', 1)})`)
    const rects = []
    const stub = { fillStyle: '', fillRect: (x, y, w, h) => rects.push({ col: stub.fillStyle, x, y, w, h }) }
    const paint = (kind, dmg, flash, f = 0) => { rects.length = 0; drawDamage(stub, 100, 100, kind, dmg, flash, f); return rects.slice() }
    ok(paint('boss', 0, 0).length === 0, 'drawDamage painted an untouched hull — the wound state must be silent until struck')
    ok(paint('bee', 1, 0).length === 0, 'an unarmored rung carries wounds — an hp-1 tier dies to one hit; no wound state exists for it')
    ok(paint('boss', 1, 0).length > 0, 'a wounded boss paints nothing — the first hit must read as progress toward the kill')
    ok(paint('galaxian', 1, 0).length > 0, 'a wounded galaxian paints nothing')
    ok(paint('flag', 1, 0).length < paint('flag', 2, 0).length && paint('flag', 2, 0).length < paint('flag', 3, 0).length,
        'flagship wound stages do not accumulate — damage must read as progress, not a switch')
    ok(paint('boss', 1, HIT_FLASH).some((r) => r.col === '#ffffff'), 'the strike flash carries no white-hot pixel — the hit does not read')
    ok(paint('boss', 0, HIT_FLASH).length > 0, 'a flash-only window paints nothing')
    const ALLOWED = {
        boss: ['#0e1747', '#ff5d5d', '#9ecbff', '#ffffff'],
        flag: ['#0e1747', '#ff5d5d', '#9ecbff', '#ffffff'],
        galaxian: ['#4a0d3d', '#ff5d5d', '#ffb8ee', '#ffffff'],
    }
    const FORBIDDEN = ['#1f9e5a', '#8fffc2', '#0c3a24', '#062818', '#ffd23f', '#ffb347', '#ff8f1f', '#ff9d7a', '#e0452e', '#38090e']
    let offPalette = null, offGrid = null
    for (const kind of Object.keys(ALLOWED)) {
        for (const dmg of [0, 1, 2, 3]) for (const flash of [0, HIT_FLASH]) for (const f of [0, 5, 13]) {
            for (const r of paint(kind, dmg, flash, f)) {
                if (!offPalette && (!ALLOWED[kind].includes(r.col) || FORBIDDEN.includes(r.col))) offPalette = `${kind} painted ${r.col}`
                if (!offGrid && ![r.x, r.y, r.w, r.h].every(Number.isInteger)) offGrid = `${kind} painted ${r.x},${r.y},${r.w},${r.h}`
            }
        }
    }
    ok(!offPalette, `damage paint left the family palette (${offPalette}) — palette law: the boss tier stays blue-family, no green→blue damage gradient`)
    ok(!offGrid, `damage paint left the integer grid (${offGrid}) — fractional fillRect coords antialias in the 224x288 store (#5515)`)
}

// ------------------------------------------------------------------ mutations ----
if (MUT) {
    section('MUTATIONS — each MUST turn an honest check red')
    const capture = () => {
        const g = makeGame(1)
        g.player.y = 250
        for (let t = 0; t < 2600; t++) {
            g.player.invuln = 30
            const bl = g.enemies.find((e) => e.state === 'beam')
            if (bl && bl.bandX) g.player.x = bl.bandX
            step(g, {})
            if (g.events.some((e) => e.type === 'captured')) return true
            if (g.end) return false
        }
        return false
    }
    const captiveDives = () => {
        const g = makeGame(1)
        g.player.y = 250
        let t = 0
        for (; t < 2600 && !g.events.some((e) => e.type === 'captured'); t++) {
            g.player.invuln = 30
            const bl = g.enemies.find((e) => e.state === 'beam')
            if (bl && bl.bandX) g.player.x = bl.bandX
            step(g, {})
        }
        if (!g.events.some((e) => e.type === 'captured')) return false
        for (let k = 0; k < 1200; k++) {
            g.player.invuln = 30
            step(g, {})
            if (g.enemies.some((e) => e.kind === 'captive' && e.state === 'dive')) return true
        }
        return false
    }
    const divesRun = () => {
        const g = makeGame(0)
        let n = 0
        for (let t = 0; t < 4000 && !g.end; t++) {
            const ev = g.events.length
            step(g, {})
            for (const e of g.events.slice(ev)) if (e.type === 'dive') n++
        }
        return n >= 3
    }
    const rescued = () => {
        const g = makeGame(1)
        for (let t = 0; t < 200 && g.phase !== 'play'; t++) step(g, {})
        g.fallers.push({ x: 112, y: 250, vy: 1.3 })
        for (let t = 0; t < 12 && !g.double; t++) step(g, {})
        return g.double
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
    tryMut('beamOff (tractor beam disabled)', { beamOff: true }, capture)
    tryMut('escortPeriod=inf (captive never dives)', { escortPeriod: 1e9 }, captiveDives)
    tryMut('diveBase=inf (no dive cadence ever)', { diveMin: 1e9, diveBase: 1e9 }, divesRun)
    tryMut('rescueDouble=false (rescue grants no double)', { rescueDouble: false }, rescued)
    // --- ARMOR ANSWERS (#12911): a boss that dies to its first hit hides the
    // two-hit rule from the sim — the hit event must never fire under it
    tryMut('hp.boss=1 (the boss dies to one hit — the armor rule hides itself)', { hp: { ...CFG.hp, boss: 1 } }, bossHitProbe)
    tryMut('bonusFirst=inf (the 20,000 threshold never comes)', { bonusFirst: 1e9 }, () => bonusChain().awards >= 2)
    tryMut('bonusEvery=inf (no second threshold after the first)', { bonusEvery: 1e9 }, () => bonusChain().awards >= 2)
    tryMut('scoreEscort=150 (the escort hold rung collapses to the plain 150)', { scoreEscort: { boss: 150 } },
        () => shootSpec({ kind: 'boss', col: 7, row: 1, hp: 2, holds: ['x-probecap'] }, false).pts === 800)
    tryMut('scoreEscortDive=400 (the escort dive rung collapses to the plain 400)', { scoreEscortDive: { boss: 400 } },
        () => shootSpec({ kind: 'boss', col: 7, row: 1, hp: 2, holds: ['x-probecap'] }, true).pts === 1600)
    // --- the transform (#10768 item 2): the gate, the rungs, the armor
    tryMut('transformAt=1e9 (the pulse never fires)', { transformAt: 1e9 },
        () => { const r = transformRun(4); return !!r.pulseEv && r.transforms.length === 3 })
    tryMut('transformAt=1 (the pulse beats the pt-300 gate)', { transformAt: 1 },
        () => transformRun(4).ptAtPulse >= 300)
    tryMut('score.scorpion=50 (the 1,000 rung collapses)', { score: { ...CFG.score, scorpion: 50 } },
        () => transformRungs().scorpion === 1000)
    tryMut('hp.galaxian=1 (the galaxian arrives unarmored)', { hp: { ...CFG.hp, galaxian: 1 } },
        () => transformRungs().hp.galaxian === 2)
    tryMut('score.butterfly=50 (the Butterfly tier pays like a bee)', { score: { ...CFG.score, butterfly: 50 } },
        () => shootSpec({ kind: 'butterfly', col: 7, row: 2 }, false).pts === 80)
    tryMut('scoreDive.boss=450 (the old dive rung comes back)', { scoreDive: { ...CFG.scoreDive, boss: 450 } },
        () => shootSpec({ kind: 'boss', col: 7, row: 1, hp: 2 }, true).pts === 400)
    // --- THE HIVE GROWS: a flattened climb must leave the live sky flat;
    // a starved first loop must show up on the ladder the pins read
    tryMut('capEvery=inf (the cap never climbs)', { capEvery: 1e9 },
        () => climb(9).peak >= 3)
    tryMut('capBase=1 (the first loop starves to one diver)', { capBase: 1 },
        () => capFor({ stage: 1 }) === 2)
}

console.log(`\ngalactcheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach((f) => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
