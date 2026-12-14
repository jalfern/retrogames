// capsulechaincheck — CAPSULE CHAIN slice 1 (the side-scrolling flight body)
// audited in plain Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, no randomness, no DOM),
// so the speed bar's three notch rates, the capsule chain (one capsule, one
// rung, one at a time), the wayshrine's deterministic schedule (the "!" tell
// ALWAYS precedes its first shot, aimed volleys on a fixed clock), the
// contact/shot death and the chain-stripping respawn, and the gate are all
// provable offline against the SAME code the tab runs. Expectations are
// LITERAL numbers, not the sim's own constants — a check that imports the
// number it audits cannot see the number change. The autopilot that drives
// the attract demo must clear the reach without a death, and every run must
// be hash-for-hash deterministic.

import {
    makeGame, step, stateHash,
    W, H, STAGE_W, HUD_H, GOAL_X,
    SHIP_W, SHIP_H, SHIP_SPEED, FIRE_CD,
    CHAIN, NOTCHES, SCROLL,
    CAPSULE_SCORE, SHRINE_HP, SHRINE_SCORE,
    TRIGGER_DX, TELL_TICKS, OPEN_TICKS, CLOSE_TICKS, SHOT_AT,
    MISSILE_HOME, GATE_BONUS, RESPAWN_INVULN, DEATH_TICKS,
} from '../src/games/CapsuleChain/sim.js'
import { plan } from '../src/games/CapsuleChain/planner.js'
import { SFX, SFX_IDS } from '../src/games/CapsuleChain/sounds.js'
import { MESSAGES, PRESS } from '../src/games/CapsuleChain/attract.js'
import { paintWorld, paintHud, drawShip, drawShrine, camXOf } from '../src/games/CapsuleChain/art.js'
import { scriptFor } from './lib/contractGames.mjs'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('capsulechaincheck')

// ---- helpers -----------------------------------------------------------
const drain = (gs) => { const ev = gs.events.map((e) => e.t); gs.events.length = 0; return ev }
const run = (gs, input, n) => { for (let i = 0; i < n; i++) step(gs, input); return drain(gs) }
// pin — freeze the camera and the ship every tick so a schedule test measures
// the shrine's clock, not the camera drift (the ship rides the screen window)
const pin = (gs, camX, px, py) => { gs.camX = camX; gs.player.x = px; gs.player.y = py; gs.player.invuln = 999999 }

// ---- the frame and the reach (literal) ----------------------------------
r.check('the frame is 256x240 with a 24px HUD strip, the reach is 3072px', W === 256 && H === 240 && HUD_H === 24 && STAGE_W === 3072, `${W}x${H} hud=${HUD_H} reach=${STAGE_W}`)
r.check('the gate stands at x3024, inside the last screen', GOAL_X === 3024 && GOAL_X < STAGE_W, `goal=${GOAL_X}`)
r.check('the ship is an 18x10 body flying at 2.0px/tick', SHIP_W === 18 && SHIP_H === 10 && SHIP_SPEED === 2.0, `${SHIP_W}x${SHIP_H} v=${SHIP_SPEED}`)
r.check('the guns fire every 8 ticks', FIRE_CD === 8, `cd=${FIRE_CD}`)

// ---- the laws, as data (literal) -----------------------------------------
r.check('the speed bar carries three notches, SLOW/CRUISE/FAST', NOTCHES.length === 3 && NOTCHES[0] === 'SLOW' && NOTCHES[1] === 'CRUISE' && NOTCHES[2] === 'FAST', NOTCHES.join('/'))
r.check('the notches scroll the world at 0.6 / 1.2 / 2.0 px per tick', SCROLL[0] === 0.6 && SCROLL[1] === 1.2 && SCROLL[2] === 2.0, SCROLL.join('/'))
r.check('slice 1\'s chain is gun → missile', CHAIN.length === 2 && CHAIN[0] === 'gun' && CHAIN[1] === 'missile', CHAIN.join(' → '))
r.check('the wayshrine takes exactly three hits and pays 300', SHRINE_HP === 3 && SHRINE_SCORE === 300, `hp=${SHRINE_HP} pay=${SHRINE_SCORE}`)
r.check('the capsule pays 500, the gate pays 1000', CAPSULE_SCORE === 500 && GATE_BONUS === 1000, `${CAPSULE_SCORE}/${GATE_BONUS}`)
r.check('the wake clock: trigger 170px, tell 30, open 96, close 90, shots at elapsed 56/16', TRIGGER_DX === 170 && TELL_TICKS === 30 && OPEN_TICKS === 96 && CLOSE_TICKS === 90 && SHOT_AT[0] === 56 && SHOT_AT[1] === 16, `${TRIGGER_DX}/${TELL_TICKS}/${OPEN_TICKS}/${CLOSE_TICKS}/${SHOT_AT.join(',')}`)
r.check('the missile seeks within 300px, death runs 55 ticks, respawn is 90 ticks of mercy', MISSILE_HOME === 300 && DEATH_TICKS === 55 && RESPAWN_INVULN === 90, `${MISSILE_HOME}/${DEATH_TICKS}/${RESPAWN_INVULN}`)

// ---- spawn ----------------------------------------------------------------
{
    const gs = makeGame()
    const p = gs.player
    r.check('the SKYLARK spawns at x40 y140 on the gun, mid notch, untouchable',
        gs.tick === 0 && gs.phase === 'play' && p.x === 40 && p.y === 140 &&
        p.chain === 0 && p.invuln === RESPAWN_INVULN && gs.speedNotch === 1 && gs.camX === 0,
        `x=${p.x} y=${p.y} chain=${CHAIN[p.chain]} notch=${gs.speedNotch}`)
    r.check('the capsule is whole and the wayshrine sleeps at full health',
        !gs.capsule.taken && gs.shrine.alive && gs.shrine.hp === 3 && gs.shrine.state === 'closed',
        `cap=${gs.capsule.taken} shrine=${gs.shrine.state}:${gs.shrine.hp}`)
}

// ---- the speed bar: taps walk the notches, the scroll follows --------------
{
    const gs = makeGame()
    step(gs, { b: true })
    const ev = drain(gs)
    r.check('one tap walks the bar up a notch and chimes it', gs.speedNotch === 2 && ev.includes('speed'), `notch=${gs.speedNotch}`)
    step(gs, { b: true })
    drain(gs)
    r.check('holding the tap never walks it twice — the tap is the edge', gs.speedNotch === 2, `notch=${gs.speedNotch}`)
    step(gs, {})
    step(gs, { b: true })
    drain(gs)
    r.check('the bar wraps FAST → SLOW', gs.speedNotch === 0, `notch=${gs.speedNotch}`)
    const rates = []
    for (const notch of [0, 1, 2]) {
        const g = makeGame()
        g.speedNotch = notch
        const x0 = g.camX
        run(g, {}, 10)
        rates.push(+(g.camX - x0).toFixed(2))
    }
    r.check('ten ticks of scroll measure 6 / 12 / 20 px — the notch IS the rate', rates[0] === 6 && rates[1] === 12 && rates[2] === 20, rates.join('/'))
}

// ---- the capsule: one rung, one at a time ----------------------------------
{
    const gs = makeGame()
    gs.camX = 760
    gs.player.x = 896; gs.player.y = 120
    step(gs, {})
    const ev = drain(gs)
    r.check('flying through the capsule turns the GUN into the MISSILE', gs.player.chain === 1 && gs.capsule.taken && ev.includes('upgrade') && gs.score === 500, `chain=${gs.player.chain} ev=${ev.join(',')}`)
    // the dud — a capsule at max chain pays, but the chain holds
    gs.capsule.taken = false
    gs.player.x = 896; gs.player.y = 120
    step(gs, {})
    const ev2 = drain(gs)
    r.check('a capsule at max chain is a dud — the chain never jumps a rung', gs.player.chain === 1 && ev2.includes('dud') && !ev2.includes('upgrade'), `chain=${gs.player.chain} ev=${ev2.join(',')}`)
}

// ---- the guns: the bolt flies straight, the missile seeks -------------------
{
    const gs = makeGame()
    gs.player.chain = 1
    pin(gs, 1600, 1600, 140)          // 192px from the shrine: outside the wake, inside the seeker
    step(gs, { a: true })
    drain(gs)
    const m = gs.bolts[0]
    r.check('the chain fires the missile, not the bolt', gs.bolts.length === 1 && m.kind === 'missile', `kind=${m && m.kind}`)
    let seeked = false
    for (let i = 0; i < 40 && gs.shrine.hp === 3; i++) {
        step(gs, {})
        if (gs.bolts.length && gs.bolts[0].vy !== 0) seeked = true
        pin(gs, 1600, 1600, 140)
        drain(gs)
    }
    r.check('the missile steers at the eye-lens and lands the hit', seeked && gs.shrine.hp === 2, `hp=${gs.shrine.hp} seeked=${seeked}`)
    // the gun, same setup: straight and flat — it flies past under the idol
    const g2 = makeGame()
    g2.player.chain = 0
    pin(g2, 1600, 1600, 140)
    step(g2, { a: true })
    drain(g2)
    const evG = []
    for (let i = 0; i < 60; i++) {
        step(g2, {})
        evG.push(...drain(g2))
        if (g2.bolts.length) { if (g2.bolts[0].vy !== 0) { evG.push('SEEKED'); break } }
        pin(g2, 1600, 1600, 140)
    }
    r.check('the gun bolt flies dead straight and never touches the idol', g2.shrine.hp === 3 && !evG.includes('shrine-hit') && !evG.includes('SEEKED'), `hp=${g2.shrine.hp}`)
}

// ---- the wayshrine's clock: the "!" always precedes the shot ----------------
{
    const gs = makeGame()
    pin(gs, 1600, 1623, 160)          // dx = 169 — one pixel inside the trigger
    const tellAt = [], openAt = [], shotAt = []
    let firstShot = null
    for (let i = 0; i < 240; i++) {
        step(gs, {})
        const t = gs.tick
        for (const e of gs.events) {
            if (e.t === 'tell') tellAt.push(t)
            else if (e.t === 'shrine-open') openAt.push(t)
            else if (e.t === 'shrine-shot') { shotAt.push(t); if (!firstShot) firstShot = gs.shots[gs.shots.length - 1] }
        }
        gs.events.length = 0
        pin(gs, 1600, 1623, 160)
    }
    r.check('the shrine wakes at 169px with the "!" tell', tellAt.length >= 1 && tellAt[0] === 1, `tell@${tellAt.join(',')}`)
    r.check('the tell holds 30 ticks before the lens opens', openAt.length >= 1 && openAt[0] - tellAt[0] === 30, `open@${openAt.join(',')} gap=${openAt[0] - tellAt[0]}`)
    r.check('the first shot lands 17 ticks after the open tick (elapsed 16), the second 40 later', shotAt.length >= 2 && shotAt[0] - openAt[0] === 17 && shotAt[1] - shotAt[0] === 40, `shots@${shotAt.join(',')}`)
    r.check('the tell ALWAYS precedes the first shot', shotAt[0] > tellAt[0], `tell=${tellAt[0]} shot=${shotAt[0]}`)
    r.check('the shot is aimed at the ship — left and down from the eye', firstShot && firstShot.vx < 0 && firstShot.vy > 0, firstShot ? `v=${firstShot.vx.toFixed(2)},${firstShot.vy.toFixed(2)}` : 'none')
    r.check('the volley closes and the shrine wakes again while the ship lingers', tellAt.length >= 2, `tells=${tellAt.length}`)
}

// ---- the trigger window is a window ------------------------------------------
{
    const cases = [[1622, false], [1623, true], [1831, true], [1833, false]]  // x for dx 170/169/-39/-41
    for (const [x, wakes] of cases) {
        const gs = makeGame()
        let woke = false
        for (let i = 0; i < 5; i++) {
            pin(gs, 1600, x, 160)     // re-pin every tick: the camera drift must not move the ship
            step(gs, {})
            if (gs.shrine.state !== 'closed') woke = true
        }
        r.check(`the shrine ${woke ? 'wakes' : 'sleeps'} at x${x} (dx ${1792 - x})`, woke === wakes, `state=${gs.shrine.state}`)
    }
}

// ---- contact and the shot are death --------------------------------------------
{
    const gs = makeGame()
    gs.camX = 1600
    gs.player.x = 1800; gs.player.y = 96; gs.player.invuln = 0
    step(gs, {})
    r.check('flying into the idol is death', gs.phase === 'dying' && gs.deaths === 1, `phase=${gs.phase}`)
    const g2 = makeGame()
    g2.player.invuln = 0
    g2.shots.push({ x: g2.player.x - 4, y: g2.player.y, vx: 2.2, vy: 0, life: 0 })
    step(g2, {})
    r.check('an aimed shot is death too', g2.phase === 'dying' && g2.deaths === 1, `phase=${g2.phase}`)
}

// ---- the death law: the chain strips, the reach goes on ---------------------------
{
    const gs = makeGame()
    gs.player.chain = 1
    gs.player.invuln = 0
    gs.player.x = 300; gs.player.y = 120
    gs.camX = 200
    gs.capsule.taken = true
    gs.shots.push({ x: gs.player.x - 4, y: gs.player.y, vx: 2.2, vy: 0, life: 0 })
    const dx = gs.player.x, dy = gs.player.y
    step(gs, {})
    r.check('death announces itself and the body is gone', gs.phase === 'dying' && gs.deaths === 1, `phase=${gs.phase}`)
    run(gs, {}, DEATH_TICKS)
    const p = gs.player
    r.check(`after ${DEATH_TICKS} ticks the ship respawns where it fell`, gs.phase === 'play' && p.x === dx && p.y === dy, `x=${p.x} y=${p.y} phase=${gs.phase}`)
    r.check('death strips the chain back to the GUN', p.chain === 0, `chain=${p.chain}`)
    r.check('the respawn is 90 ticks of mercy', p.invuln === RESPAWN_INVULN, `invuln=${p.invuln}`)
    r.check('the reach goes on — the capsule stays taken, the shrine stays as it was', gs.capsule.taken && gs.shrine.alive && gs.shrine.state === 'closed', `cap=${gs.capsule.taken} shrine=${gs.shrine.state}`)
}

// ---- the gate ------------------------------------------------------------------------
{
    const gs = makeGame()
    gs.camX = STAGE_W - W
    gs.player.x = GOAL_X - 1; gs.player.y = 120
    step(gs, {})
    r.check('one pixel short of the gate the reach is still on', gs.phase === 'play' && !gs.end, `phase=${gs.phase}`)
    gs.player.x = GOAL_X
    step(gs, {})
    const ev = drain(gs)
    r.check('the gate clears the stage — +1000 and the end', gs.phase === 'won' && gs.end && gs.end.reason === 'gate' && gs.score === GATE_BONUS && ev.includes('gate'), `score=${gs.score} end=${JSON.stringify(gs.end)}`)
    run(gs, { right: true }, 30)
    r.check('a cleared reach stays cleared', gs.phase === 'won', `phase=${gs.phase}`)
}

// ---- winnable: the autopilot clears the reach without a death ------------------------
{
    const gs = makeGame()
    let ticks = 0
    while (gs.phase !== 'won' && ticks < 20000) { step(gs, plan(gs)); gs.events.length = 0; ticks++ }
    r.check('the attract autopilot clears the reach', gs.phase === 'won' && gs.end && gs.end.reason === 'gate', `ticks=${ticks} phase=${gs.phase}`)
    r.check('it clears WITHOUT a death — the reach is provably winnable', gs.deaths === 0, `deaths=${gs.deaths}`)
    r.check('the clear pays the whole ledger: capsule 500 + idol 300 + gate 1000', gs.score === 1800, `score=${gs.score}`)
    r.check('it flew the line: capsule taken, idol rubble', gs.capsule.taken && !gs.shrine.alive, `cap=${gs.capsule.taken} shrine=${gs.shrine.alive}`)
    r.check('the clear takes under 20000 ticks (under ~5.5 world-minutes)', ticks < 20000, `ticks=${ticks}`)
}

// ---- determinism -------------------------------------------------------------------------
{
    const fly = () => {
        const g = makeGame()
        let t = 0
        while (g.phase !== 'won' && t < 20000) { step(g, plan(g)); t++ }
        return stateHash(g)
    }
    const h1 = fly(), h2 = fly()
    r.check('the same pads fly the same run, hash-for-hash', h1 === h2 && /^[0-9a-f]+$/.test(h1), `${h1} vs ${h2}`)
    const idle = makeGame()
    run(idle, {}, 600)
    r.check('a different input stream is a different run', stateHash(idle) !== h1, `idle=${stateHash(idle)}`)
}

// ---- the contract wiring ------------------------------------------------------------------
{
    const script = scriptFor('capsule-chain')
    r.check('the soak driver exists and runs 600 honest ticks', Array.isArray(script) && script.length === 600 && script.every((p) => p && typeof p === 'object'), `${script && script.length}`)
}

// ---- the paint survives a headless pass ----------------------------------------------------
{
    const stub = new Proxy({}, {
        get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
        set: () => true,
    })
    let threw = false
    try {
        const gs = makeGame()
        paintWorld(stub, gs)
        paintHud(stub, gs)
        // every pose the renderer can be asked for
        gs.shrine.state = 'tell'; paintWorld(stub, gs)
        gs.shrine.state = 'open'; gs.shrine.hitT = 4
        gs.shots.push({ x: 1797, y: 96, vx: -2.2, vy: 0.5, life: 3 })
        gs.bolts.push({ x: 500, y: 120, vx: 6.5, vy: -1.4, kind: 'missile', life: 2 })
        gs.bolts.push({ x: 520, y: 120, vx: 6, vy: 0, kind: 'gun', life: 2 })
        paintWorld(stub, gs); paintHud(stub, gs)
        gs.shrine.alive = false; gs.shrine.hp = 0
        gs.capsule.taken = true
        gs.player.chain = 1; gs.player.invuln = 30
        paintWorld(stub, gs)
        gs.phase = 'dying'; paintWorld(stub, gs); paintHud(stub, gs)
        gs.phase = 'won'; gs.score = 1800; gs.speedNotch = 2
        paintWorld(stub, gs); paintHud(stub, gs)
        drawShip(stub, { x: 10, y: 100 }, 3, 0)
        drawShip(stub, { x: 10, y: 100 }, 3, 1)
        for (const st of ['closed', 'tell', 'open']) drawShrine(stub, { x: 100, state: st, alive: true, hp: 3, hitT: 0 }, 0, 2)
        drawShrine(stub, { x: 100, state: 'open', alive: false, hp: 0, hitT: 0 }, 0, 2)
        camXOf(gs)
    } catch { threw = true }
    r.check('paintWorld, paintHud and the sprites survive a headless pass', !threw)
    r.check('the painters are module functions', typeof paintWorld === 'function' && typeof paintHud === 'function' && typeof drawShip === 'function' && typeof drawShrine === 'function')
}

// ---- the voice and the copy --------------------------------------------------------------------------------
{
    const ok = SFX_IDS.length >= 10 && SFX_IDS.every((id) =>
        Array.isArray(SFX[id]) && SFX[id].length > 0 &&
        SFX[id].every((v) => ['tone', 'sweep', 'noise', 'fanfare'].includes(v.k)))
    r.check('every action has a synthesized voice', ok, `${SFX_IDS.length} sfx`)
    r.check('the speed bar chimes in three pitches — one per notch', SFX.speed0 && SFX.speed1 && SFX.speed2 && SFX.speed0 !== SFX.speed1 && SFX.speed1 !== SFX.speed2)
    r.check('the attract copy cycles real lines', typeof PRESS === 'string' && PRESS.length > 0 && MESSAGES.length >= 6 && MESSAGES.every((m) => typeof m === 'string' && m.length > 0), `${MESSAGES.length} messages`)
}

// ---- mutants: prove the checks can fail --------------------------------------------------------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/capsulechaincheck.mjs'
    const MUTANTS = [
        ['the capsule never upgrades the gun', 'src/games/CapsuleChain/sim.js', 'const next = Math.min(p.chain + 1, CHAIN.length - 1)', 'const next = p.chain'],
        ['death leaves the chain intact', 'src/games/CapsuleChain/sim.js', 'p.chain = 0', 'p.chain = p.chain'],
        ['the wayshrine fires before its tell', 'src/games/CapsuleChain/sim.js', 'export const TELL_TICKS = 30', 'export const TELL_TICKS = 1'],
        ['the speed bar ignores the notch', 'src/games/CapsuleChain/sim.js', 'export const SCROLL = [0.6, 1.2, 2.0]', 'export const SCROLL = [1.2, 1.2, 1.2]'],
        ['the gate pays nothing', 'src/games/CapsuleChain/sim.js', 'gs.score += GATE_BONUS', 'gs.score += 0'],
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