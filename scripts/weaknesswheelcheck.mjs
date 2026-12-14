// weaknesswheelcheck — WEAKNESS WHEEL slice 1 (the run-and-gun body) audited
// in plain Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, no randomness, no DOM),
// so the run/jump/slide physics, the finite-ammo cannon, the RUSTER damage
// table (exactly three hits, then the burst and the drop), the two-tick charge
// wind-up, the contact rule with its mercy window, the pit death and the stage
// restart, and the gate are all provable offline against the SAME code the tab
// runs. Expectations
// are LITERAL numbers, not the sim's own constants — a check that imports the
// number it audits cannot see the number change. The autopilot that drives
// the attract demo must clear the line without a death, and every run must be
// hash-for-hash deterministic.

import {
    makeGame, step, stateHash,
    W, H, GROUND_Y, STAGE_W, GROUNDS, GIRDERS, GOAL_X,
    PLAYER_W, PLAYER_H, PLAYER_HP, RUN_SPEED, JUMP_VY, GRAVITY,
    SLIDE_SPEED, SLIDE_TICKS, SLIDE_H, MAX_AMMO, START_AMMO,
    FIRE_COOLDOWN, WALKER_HP, WALKER_W, CONTACT_DMG, INVULN_TICKS,
    DEATH_TICKS, PIT_Y, GATE_BONUS, KILL_SCORE, PICKUP_AMMO, DROP_AMMO,
} from '../src/games/WeaknessWheel/sim.js'
import { plan } from '../src/games/WeaknessWheel/planner.js'
import { SFX, SFX_IDS } from '../src/games/WeaknessWheel/sounds.js'
import { MESSAGES, PRESS } from '../src/games/WeaknessWheel/attract.js'
import { paintWorld, paintHud, drawPlayer, drawWalker, camXOf } from '../src/games/WeaknessWheel/art.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('weaknesswheelcheck')

// ---- helpers -----------------------------------------------------------
const drain = (gs) => { const ev = gs.events.map((e) => e.t); gs.events.length = 0; return ev }
const run = (gs, input, n) => { for (let i = 0; i < n; i++) step(gs, input); return drain(gs) }

// ---- the frame and the line (literal) ------------------------------------
r.check('the frame is 256x240 at a 196px deck, the line is 1920px', W === 256 && H === 240 && GROUND_Y === 196 && STAGE_W === 1920, `${W}x${H} deck=${GROUND_Y} line=${STAGE_W}`)
r.check('the line is four ground segments with three 48px pits', GROUNDS.length === 4 &&
    GROUNDS[0].x === 0 && GROUNDS[0].w === 560 &&
    GROUNDS[1].x === 608 && GROUNDS[1].w === 400 &&
    GROUNDS[2].x === 1056 && GROUNDS[2].w === 368 &&
    GROUNDS[3].x === 1472 && GROUNDS[3].w === 448,
    GROUNDS.map((g) => `${g.x}+${g.w}`).join(' '))
r.check('the gate stands at x1856, the death plane is below the frame', GOAL_X === 1856 && PIT_Y === H + 24, `goal=${GOAL_X} pit=${PIT_Y}`)
r.check('five girder platforms hang over the line', GIRDERS.length === 5, `${GIRDERS.length}`)

// ---- the rules (literal) ---------------------------------------------------
r.check('VOLT-9 has 16 hp and 16 ammo to start', PLAYER_HP === 16 && MAX_AMMO === 16 && START_AMMO === 16, `hp=${PLAYER_HP} ammo=${START_AMMO}/${MAX_AMMO}`)
r.check('the run is 1.7px/tick and the jump is an upward impulse', RUN_SPEED === 1.7 && JUMP_VY < 0 && GRAVITY > 0, `run=${RUN_SPEED} jump=${JUMP_VY} g=${GRAVITY}`)
r.check('the slide outruns the run: 2.9 vs 1.7, 26 ticks, low profile', SLIDE_SPEED === 2.9 && SLIDE_SPEED > RUN_SPEED && SLIDE_TICKS === 26 && SLIDE_H === 14 && SLIDE_H < PLAYER_H, `slide=${SLIDE_SPEED} ticks=${SLIDE_TICKS} h=${SLIDE_H}`)
r.check('the cannon fires every 10 ticks at one ammo a bolt', FIRE_COOLDOWN === 10, `cd=${FIRE_COOLDOWN}`)
r.check('a RUSTER takes exactly three hits', WALKER_HP === 3, `hp=${WALKER_HP}`)
r.check('contact costs 4 hp and buys a 70-tick mercy window', CONTACT_DMG === 4 && INVULN_TICKS === 70, `dmg=${CONTACT_DMG} invuln=${INVULN_TICKS}`)
r.check('a kill pays 200, the gate pays 1000, cells pay 6 and drops 4', KILL_SCORE === 200 && GATE_BONUS === 1000 && PICKUP_AMMO === 6 && DROP_AMMO === 4, `${KILL_SCORE}/${GATE_BONUS}/${PICKUP_AMMO}/${DROP_AMMO}`)
r.check('the death burst runs 55 ticks before the stage restarts', DEATH_TICKS === 55, `${DEATH_TICKS}`)

// ---- spawn ------------------------------------------------------------------
{
    const gs = makeGame()
    const p = gs.player
    r.check('VOLT-9 spawns on the deck at x40, whole and loaded',
        gs.tick === 0 && gs.phase === 'play' && p.x === 40 && p.y === GROUND_Y &&
        p.hp === 16 && p.ammo === 16 && p.grounded === true,
        `x=${p.x} y=${p.y} hp=${p.hp} ammo=${p.ammo}`)
    r.check('three RUSTERS hold the line at full health',
        gs.walkers.length === 3 && gs.walkers.every((w) => w.alive && w.hp === 3),
        gs.walkers.map((w) => `${Math.round(w.x)}:${w.hp}`).join(' '))
}

// ---- the run ----------------------------------------------------------------
{
    const gs = makeGame()
    run(gs, { right: true }, 60)
    r.check('60 ticks of run covers 102px — 1.7px/tick exactly', Math.round(gs.player.x) === 142, `x=${gs.player.x.toFixed(2)}`)
}

// ---- the jump ----------------------------------------------------------------
{
    const gs = makeGame()
    step(gs, { a: true })
    const ev = drain(gs)
    let minY = gs.player.y
    for (let i = 0; i < 50; i++) { step(gs, {}); minY = Math.min(minY, gs.player.y) }
    drain(gs)
    r.check('the jump rises at least 60px and announces itself', ev.includes('jump') && GROUND_Y - minY >= 60, `rise=${(GROUND_Y - minY).toFixed(1)}`)
    r.check('the jump lands back on the deck within 50 ticks', gs.player.grounded && gs.player.y === GROUND_Y, `y=${gs.player.y} grounded=${gs.player.grounded}`)
    // the press edge, never the hold: a button held through the whole arc never re-fires
    const held = makeGame()
    step(held, { a: true })
    run(held, { a: true }, 60)
    drain(held)
    r.check('holding jump never re-fires it — the press is the edge', held.player.grounded && held.player.y === GROUND_Y, `y=${held.player.y} grounded=${held.player.grounded}`)
}

// ---- the slide ----------------------------------------------------------------
{
    const gs = makeGame()
    run(gs, { right: true }, 20)
    const x0 = gs.player.x
    step(gs, { down: true, a: true, right: true })
    const ev = drain(gs)
    r.check('down + jump on the run starts the slide with its spark', gs.player.state === 'slide' && ev.includes('slide'), `state=${gs.player.state}`)
    run(gs, { right: true }, 10)
    const dx = gs.player.x - x0
    r.check('the slide outruns the run — 29px in ten ticks', gs.player.state === 'slide' && dx >= 27 && dx <= 31, `dx=${dx.toFixed(1)} state=${gs.player.state}`)
    run(gs, { right: true }, 20)
    r.check('the slide ends on its 26 ticks and cools down', gs.player.state !== 'slide' && gs.player.slideCd > 0, `state=${gs.player.state} cd=${gs.player.slideCd}`)
}

// ---- the cannon ----------------------------------------------------------------
{
    const gs = makeGame()
    step(gs, { b: true })
    let ev = drain(gs)
    r.check('one bolt costs one ammo and announces the shot', gs.player.ammo === 15 && gs.bolts.length === 1 && ev.includes('fire'), `ammo=${gs.player.ammo} bolts=${gs.bolts.length}`)
    run(gs, { b: true }, 9)
    r.check('the cooldown holds the barrel for ten ticks', gs.bolts.length === 1 && gs.player.ammo === 15, `bolts=${gs.bolts.length}`)
    step(gs, { b: true })
    drain(gs)
    r.check('the eleventh tick fires the second bolt', gs.bolts.length === 2 && gs.player.ammo === 14, `bolts=${gs.bolts.length} ammo=${gs.player.ammo}`)
    // the dry click — the press edge with an empty barrel
    gs.player.ammo = 0
    step(gs, { b: false }); drain(gs)
    step(gs, { b: true })
    ev = drain(gs)
    r.check('an empty cannon clicks dry and fires nothing', ev.includes('empty') && gs.bolts.length === 2, `ev=${ev.join(',')} bolts=${gs.bolts.length}`)
}

// ---- the damage table: exactly three hits -------------------------------------
{
    const gs = makeGame()
    const w = gs.walkers[0]
    for (let i = 0; i < 2; i++) {
        gs.bolts.push({ x: w.x + 5, y: GROUND_Y - 12, vx: 0, life: 0 })
        step(gs, {})
        const ev = drain(gs)
        if (i === 0) r.check('the first bolt takes a RUSTER to 2 hp', w.hp === 2 && w.alive && ev.includes('hit'), `hp=${w.hp}`)
        else r.check('the second bolt takes it to 1 — still standing', w.hp === 1 && w.alive && ev.includes('hit'), `hp=${w.hp}`)
    }
    gs.bolts.push({ x: w.x + 5, y: GROUND_Y - 12, vx: 0, life: 0 })
    step(gs, {})
    const ev = drain(gs)
    r.check('the third bolt bursts it — the wheel of three is exact', !w.alive && w.hp === 0 && ev.includes('boom') && !ev.includes('hit'), `alive=${w.alive} ev=${ev.join(',')}`)
    r.check('the burst pays 200 and drops a cell', gs.score === 200 && gs.cells.some((c) => c.drop), `score=${gs.score} drops=${gs.cells.filter((c) => c.drop).length}`)
    // the drop settles on the deck and pays 4
    const drop = gs.cells.find((c) => c.drop)
    for (let i = 0; i < 30; i++) step(gs, {})
    drain(gs)
    r.check('the dropped cell settles on the deck', drop.rest && Math.round(drop.y) === GROUND_Y - 8, `y=${drop.y} rest=${drop.rest}`)
    gs.player.x = drop.x - 8
    gs.player.y = GROUND_Y
    gs.player.ammo = 5
    step(gs, {})
    const ev2 = drain(gs)
    r.check('the drop refills +4 and is consumed', gs.player.ammo === 9 && ev2.includes('pickup'), `ammo=${gs.player.ammo}`)
}

// ---- the cell pickup and its cap -----------------------------------------------
{
    const gs = makeGame()
    const cell = gs.cells.find((c) => !c.drop && c.y === GROUND_Y - 10)
    gs.player.ammo = 14
    gs.player.x = cell.x - 8
    gs.player.y = GROUND_Y
    step(gs, {})
    const ev = drain(gs)
    r.check('a cell refills +6 and caps at the barrel maximum', gs.player.ammo === MAX_AMMO && ev.includes('pickup') && !gs.cells.includes(cell), `ammo=${gs.player.ammo}`)
}

// ---- contact and the mercy window -----------------------------------------------
{
    const gs = makeGame()
    const w = gs.walkers[0]
    gs.player.invuln = 0
    gs.player.x = w.x
    step(gs, {})
    const ev = drain(gs)
    // the first aggro tick is the wind-up — the walker plants instead of drifting
    // into the bite — and the knockback still moves VOLT-9 exactly 12px away
    r.check('a RUSTER bite costs 4 hp, knocks back 12px, and announces', gs.player.hp === 12 && gs.player.x === 418 && ev.includes('hurt'), `hp=${gs.player.hp} x=${gs.player.x} w=${w.x}`)
    r.check('the mercy window opens for 70 ticks', gs.player.invuln === INVULN_TICKS, `invuln=${gs.player.invuln}`)
    step(gs, {})
    drain(gs)
    r.check('the second bite inside the window does nothing', gs.player.hp === 12, `hp=${gs.player.hp}`)
}

// ---- the charge telegraph: the wind-up before the lunge -------------------------------
{
    const gs = makeGame()
    const w = gs.walkers[0]
    gs.player.x = w.x + 60            // inside the aggro ring, not touching
    const x0 = w.x
    step(gs, {})
    drain(gs)
    r.check('aggro opens with a wind-up — the RUSTER plants and stares, no lunge',
        w.state === 'telegraph' && w.x === x0 && w.face === 1, `state=${w.state} x=${w.x} face=${w.face}`)
    step(gs, {})
    drain(gs)
    r.check('the wind-up is two ticks long — still planted on the second',
        w.state === 'telegraph' && w.x === x0, `state=${w.state} x=${w.x}`)
    step(gs, {})
    drain(gs)
    r.check('the third tick hands off to the charge — the lunge moves at last',
        w.state === 'charge' && w.x > x0, `state=${w.state} x=${w.x}`)
}

// ---- the pit death and the stage restart ------------------------------------------
{
    const gs = makeGame()
    gs.player.x = 540
    let ev = []
    for (let i = 0; i < 80 && gs.phase === 'play'; i++) ev = ev.concat(run(gs, { right: true }, 1))
    r.check('walking into the pit is a death, announced', gs.phase === 'dying' && gs.deaths === 1 && ev.includes('death'), `phase=${gs.phase} deaths=${gs.deaths}`)
    r.check('the death plane is below the frame', gs.player.y > PIT_Y, `y=${Math.round(gs.player.y)}`)
    for (let i = 0; i < DEATH_TICKS; i++) step(gs, {})
    drain(gs)
    const p = gs.player
    r.check('the stage you died on restarts — fresh body, fresh ammo, fresh garrison',
        gs.phase === 'play' && p.x === 40 && p.hp === 16 && p.ammo === 16 &&
        gs.walkers.every((w) => w.alive && w.hp === 3) && gs.deaths === 1,
        `phase=${gs.phase} x=${p.x} hp=${p.hp} ammo=${p.ammo}`)
}

// ---- the gate ------------------------------------------------------------------------
{
    const gs = makeGame()
    gs.player.x = GOAL_X - 6
    for (let i = 0; i < 10 && gs.phase === 'play'; i++) step(gs, { right: true })
    const ev = drain(gs)
    r.check('the gate ends the stage — clear, paid, announced',
        gs.phase === 'won' && gs.end && gs.end.reason === 'gate' && gs.score === GATE_BONUS && ev.includes('gate'),
        `phase=${gs.phase} score=${gs.score}`)
}

// ---- the autopilot clears the line (the attract brain) ---------------------------------
{
    const gs = makeGame()
    let ticks = 0
    while (gs.phase !== 'won' && ticks < 3000) { step(gs, plan(gs)); drain(gs); ticks++ }
    r.check('the autopilot clears the line inside 3000 ticks', gs.phase === 'won', `phase=${gs.phase} ticks=${ticks}`)
    r.check('the autopilot loses nobody and pays 1600', gs.deaths === 0 && gs.score === 1600, `deaths=${gs.deaths} score=${gs.score}`)
}

// ---- determinism -------------------------------------------------------------------------
{
    const hashesA = [], hashesB = []
    for (const store of [hashesA, hashesB]) {
        const gs = makeGame()
        let t = 0
        while (gs.phase !== 'won' && t < 3000) {
            step(gs, plan(gs)); drain(gs); t++
            if (t % 100 === 0) store.push(stateHash(gs))
        }
        store.push(stateHash(gs))
    }
    r.check('the same pads hash-for-hash the same run', hashesA.length === hashesB.length && hashesA.every((h, i) => h === hashesB[i]), `${hashesA.length} checkpoints`)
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
        gs.player.state = 'slide'; paintWorld(stub, gs)
        gs.player.state = 'air'; gs.player.invuln = 30; gs.player.face = -1; paintWorld(stub, gs)
        gs.player.state = 'run'; gs.player.anim = 6; paintWorld(stub, gs)
        gs.player.state = 'dead'; paintWorld(stub, gs)
        gs.walkers[0].hitT = 4; gs.walkers[1].state = 'charge'; gs.walkers[2].alive = false
        gs.bolts.push({ x: 100, y: 180, vx: -5.2, life: 3 })
        paintWorld(stub, gs)
        gs.phase = 'won'; gs.player.hp = 0; gs.player.ammo = 0
        paintWorld(stub, gs); paintHud(stub, gs)
        drawPlayer(stub, { x: 10, y: 100, state: 'idle', face: 1, anim: 0, invuln: 0 }, 0, 0)
        drawWalker(stub, { x: 10, face: -1, anim: 3, state: 'patrol', hitT: 0, alive: true }, 0, 0)
        drawWalker(stub, { x: 10, face: 1, anim: 3, state: 'telegraph', hitT: 0, alive: true, telegraphT: 1 }, 0, 0)
        camXOf(gs)
    } catch { threw = true }
    r.check('paintWorld, paintHud and the sprites survive a headless pass', !threw)
    r.check('the painters are module functions', typeof paintWorld === 'function' && typeof paintHud === 'function' && typeof drawPlayer === 'function' && typeof drawWalker === 'function')
}

// ---- the voice and the copy --------------------------------------------------------------------------------
{
    const ok = SFX_IDS.length >= 10 && SFX_IDS.every((id) =>
        Array.isArray(SFX[id]) && SFX[id].length > 0 &&
        SFX[id].every((v) => ['tone', 'sweep', 'noise', 'fanfare', 'death'].includes(v.k)))
    r.check('every action has a synthesized voice', ok, `${SFX_IDS.length} sfx`)
    r.check('the attract copy cycles real lines', typeof PRESS === 'string' && PRESS.length > 0 && MESSAGES.length >= 6 && MESSAGES.every((m) => typeof m === 'string' && m.length > 0), `${MESSAGES.length} messages`)
}

// ---- mutants: prove the checks can fail --------------------------------------------------------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/weaknesswheelcheck.mjs'
    const MUTANTS = [
        ['the RUSTER dies at two hits (the wheel of three broken)', 'src/games/WeaknessWheel/sim.js', 'export const WALKER_HP = 3', 'export const WALKER_HP = 2'],
        ['the slide crawls at run speed', 'src/games/WeaknessWheel/sim.js', 'export const SLIDE_SPEED = 2.9', 'export const SLIDE_SPEED = 1.7'],
        ['the gate pays nothing', 'src/games/WeaknessWheel/sim.js', 'gs.score += GATE_BONUS', 'gs.score += 0'],
        ['gravity doubled — the jump cannot reach the far rim', 'src/games/WeaknessWheel/sim.js', 'export const GRAVITY = 0.24', 'export const GRAVITY = 0.48'],
        ['the charge lunges with no wind-up (the telegraph cut)', 'src/games/WeaknessWheel/sim.js', "w.state = 'telegraph'", "w.state = 'charge'"],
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