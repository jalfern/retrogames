// blueblurcheck — BLUE BLUR (#7416, slice 1) audited in plain Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, all randomness from the
// seed, no DOM), so the momentum laws, the loop's energy gate, the ring
// economy and the winnability proof are all provable offline against the SAME
// code the tab runs. Expectations are LITERAL numbers, not the sim's own
// constants — a check that imports the number it audits cannot see the number
// change. The loop is a real gate: the minimum legal entry speed is pinned
// from first principles (v_top^2 = v0^2 - 4gR must stay positive), the attract
// autopilot must hold its entry INSIDE that band (the proof the loop is
// winnable at the minimum), and every run must be hash-for-hash deterministic.

import {
    makeGame, step, stateHash, thistlePos,
    W, H, FIXED_DT, ACC, FRIC, MAX_V, GRAV, JUMP_V, SLOPE_G,
    LOOP_R, LOOP_MIN_V, WORLD_W, GOAL_X, LOOP_X,
} from '../src/games/BlueBlur/sim.js'
import { plan } from '../src/games/BlueBlur/planner.js'
import { SFX } from '../src/games/BlueBlur/sounds.js'
import { MESSAGES, PRESS } from '../src/games/BlueBlur/attract.js'
import { text5, textWidth, paintWorld, paintHud } from '../src/games/BlueBlur/art.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('blueblurcheck')

// ---- literal constants (the rules, not the constants) -------------------
r.check('the frame is 320x224 at a fixed 60Hz step', W === 320 && H === 224 && FIXED_DT === 1000 / 60, `${W}x${H}`)
r.check('foot acceleration is 0.055 and the flat top speed 6.4', ACC === 0.055 && MAX_V === 6.4, `acc=${ACC} max=${MAX_V}`)
r.check('gravity is 0.25 and the jump leaves at 7.2', GRAV === 0.25 && JUMP_V === 7.2, `g=${GRAV} jump=${JUMP_V}`)
r.check('the world is 2600px with the goal sign at 2520', WORLD_W === 2600 && GOAL_X === 2520, `world=${WORLD_W} goal=${GOAL_X}`)
r.check('the loop stands at x1450 with a 56px radius', LOOP_X === 1450 && LOOP_R === 56, `loop=${LOOP_X} r=${LOOP_R}`)

// ---- the gate is real: pinned from first principles ----------------------
{
    // v_top^2 = v0^2 - 4gR: the entry below sqrt(4gR) can never reach the top.
    const energyTop = 4 * GRAV * LOOP_R // = 56
    r.check('the legal minimum entry is sqrt(4gR)*1.02 = 7.633', Math.abs(LOOP_MIN_V - Math.sqrt(energyTop) * 1.02) < 1e-9 && Math.abs(LOOP_MIN_V - 7.633) < 0.001, String(LOOP_MIN_V.toFixed(4)))
    r.check('the entry energy clears the top by the 2% margin', LOOP_MIN_V * LOOP_MIN_V > energyTop, `${(LOOP_MIN_V ** 2).toFixed(2)} > ${energyTop}`)
    r.check('flat running can NEVER clear the loop — MAX_V is under the gate', MAX_V < LOOP_MIN_V, `${MAX_V} < ${LOOP_MIN_V.toFixed(3)}`)
    r.check('a jump cannot skip the loop — apex 103.7px is under the 112px ring', (JUMP_V * JUMP_V) / (2 * GRAV) < 2 * LOOP_R, `apex=${((JUMP_V * JUMP_V) / (2 * GRAV)).toFixed(1)}`)
}

// gate entry helper: place the runner on the apron at a literal entry speed
function gateRun(v0) {
    const gs = makeGame({ seed: 1 })
    const p = gs.player
    p.x = LOOP_X - 60; p.y = 190; p.vx = v0; p.grounded = true
    let entered = false
    for (let i = 0; i < 400; i++) {
        step(gs, { right: true })
        if (p.looping) entered = true
        if (!p.looping && entered) break
    }
    return gs
}
{
    const clear = gateRun(7.633)
    r.check('entry at the legal minimum 7.633 CLEARS the loop', clear.stats.loopsCleared === 1, `cleared=${clear.stats.loopsCleared}`)
    const slide = gateRun(7.633 * 0.98)
    r.check('entry at 0.98x the minimum slides back down', slide.stats.loopsFailed === 1 && slide.player.vx < 0, `failed=${slide.stats.loopsFailed} vx=${slide.player.vx.toFixed(2)}`)
    const fast = gateRun(8.633)
    r.check('entry a full px/tick above the minimum clears with room', fast.stats.loopsCleared === 1, `cleared=${fast.stats.loopsCleared}`)
}

// ---- the momentum laws ----------------------------------------------------
{
    const gs = makeGame({ seed: 1 })
    gs.player.x = 1600; gs.player.y = 190; gs.player.grounded = true
    for (let i = 0; i < 40; i++) step(gs, { right: true })
    r.check('40 ticks of held right build exactly 2.2 px/tick (0.055 x 40)', Math.abs(gs.player.vx - 2.2) < 1e-9, String(gs.player.vx))
    for (let i = 0; i < 60; i++) step(gs, {})
    r.check('release bleeds to a dead stop (friction 0.075)', gs.player.vx === 0, String(gs.player.vx))
}
{
    // the payback fall: 4 px/tick in, more than 7 out — height becomes speed
    const gs = makeGame({ seed: 1 })
    gs.player.x = 1065; gs.player.y = 150; gs.player.vx = 4; gs.player.grounded = true
    for (let i = 0; i < 60; i++) step(gs, { right: true })
    r.check('the fall pays: v4 in, v7+ out of the cliff', gs.player.vx > 7, `exit=${gs.player.vx.toFixed(2)}`)
}
{
    // the climb costs: the slope force outruns foot acceleration
    // (placed past x=880 — clear of the basin draft's lift)
    const gs = makeGame({ seed: 1 })
    gs.player.x = 900; gs.player.y = 179; gs.player.vx = 5; gs.player.grounded = true
    for (let i = 0; i < 20; i++) step(gs, { right: true })
    r.check('the climb costs: v5 in, under v3 out after 20 ticks', gs.player.vx < 3, `exit=${gs.player.vx.toFixed(2)}`)
    r.check('slope force is 1.0 x the local grade', SLOPE_G === 1.0, String(SLOPE_G))
}

// ---- no soft-lock: the basin draft guarantees the climb -------------------
{
    const gs = makeGame({ seed: 1 })
    gs.player.x = 820; gs.player.y = 194; gs.player.vx = 0; gs.player.grounded = true
    for (let i = 0; i < 900; i++) step(gs, { right: true })
    r.check('a standstill at the climb foot always works over the crest', gs.player.x > 1060, `x=${Math.round(gs.player.x)}`)
}

// ---- the ring economy ------------------------------------------------------
{
    const gs = makeGame({ seed: 1 })
    gs.player.x = 100; gs.player.y = 170; gs.player.grounded = true
    for (let i = 0; i < 60; i++) step(gs, { right: true })
    r.check('the start ring line pays exactly 5 windrings', gs.rings === 5, `rings=${gs.rings}`)
    r.check('each windring books 10 points', gs.score === 50, `score=${gs.score}`)
}
{
    // hit with rings: they scatter (seeded fan), insurance, invulnerability
    const gs = makeGame({ seed: 1 })
    const tp = thistlePos(gs.thistles[0], 0)
    gs.player.x = tp.x - 6; gs.player.y = tp.y; gs.player.grounded = true; gs.rings = 6
    for (let i = 0; i < 10; i++) { step(gs, { right: true }); if (gs.scatter.length) break }
    r.check('a hit with 6 rings scatters all 6 and zeroes the purse', gs.scatter.length === 6 && gs.rings === 0, `scatter=${gs.scatter.length} rings=${gs.rings}`)
    r.check('the scatter grants 100 ticks of invulnerability', gs.player.invuln === 100, String(gs.player.invuln))
    r.check('the hit knocks Zeph back', gs.player.vx < 0, String(gs.player.vx.toFixed(2)))
}
{
    // hit with no rings: a life
    const gs = makeGame({ seed: 1 })
    const tp = thistlePos(gs.thistles[0], 0)
    gs.player.x = tp.x - 6; gs.player.y = tp.y; gs.player.grounded = true; gs.rings = 0
    for (let i = 0; i < 10; i++) { step(gs, { right: true }); if (gs.phase === 'dead') break }
    r.check('a hit with an empty purse costs a life', gs.phase === 'dead' && gs.lives === 2, `phase=${gs.phase} lives=${gs.lives}`)
}
{
    // stomp: pop from above, bounce
    const gs = makeGame({ seed: 1 })
    const tp = thistlePos(gs.thistles[0], 0)
    gs.player.x = tp.x; gs.player.y = tp.y - 30; gs.player.vy = 3; gs.player.grounded = false
    for (let i = 0; i < 20; i++) { step(gs, {}); if (!gs.thistles[0].alive) break }
    r.check('a stomp pops the thistle and books 100', !gs.thistles[0].alive && gs.stats.thistlesPopped === 1 && gs.score >= 100, `alive=${gs.thistles[0].alive} score=${gs.score}`)
    r.check('the stomp bounce leaves at -4.6', Math.abs(gs.player.vy + 4.6) < 0.51, String(gs.player.vy.toFixed(2)))
}

// ---- slide-back recovery: the ladder always pays ---------------------------
{
    const gs = makeGame({ seed: 1 })
    gs.player.x = LOOP_X - 120; gs.player.y = 190; gs.player.vx = 6; gs.player.grounded = true
    let cleared = false
    for (let i = 0; i < 2400 && !cleared; i++) {
        step(gs, plan(gs))
        if (gs.stats.loopsCleared > 0) cleared = true
    }
    r.check('a forced slide-back recovers via the ladder and clears', gs.stats.loopsFailed >= 1 && cleared, `failed=${gs.stats.loopsFailed} cleared=${gs.stats.loopsCleared}`)
}

// ---- the autopilot: the attract proof, the win, determinism ----------------
function autopilot(seed = 1, maxTicks = 3600) {
    const gs = makeGame({ seed })
    for (let i = 0; i < maxTicks && !gs.end; i++) {
        step(gs, plan(gs))
        gs.events.length = 0
    }
    return gs
}
const A = autopilot(1)
const B = autopilot(1)
r.check('the autopilot reaches the goal — the stage is winnable', A.phase === 'won' && A.end.reason === 'goal', `phase=${A.phase} tick=${A.tick}`)
r.check('the autopilot clears the loop exactly once, never failing', A.stats.loopsCleared === 1 && A.stats.loopsFailed === 0, `cleared=${A.stats.loopsCleared} failed=${A.stats.loopsFailed}`)
r.check('the autopilot holds the entry INSIDE the legal-minimum band — the attract proof', A.stats.loopEntryV >= LOOP_MIN_V && A.stats.loopEntryV <= LOOP_MIN_V + 0.8, `entryV=${A.stats.loopEntryV.toFixed(3)} band=[${LOOP_MIN_V.toFixed(3)}, ${(LOOP_MIN_V + 0.8).toFixed(3)}]`)
r.check('the autopilot finishes inside 60 sim seconds', A.tick < 3600, `tick=${A.tick}`)
r.check('the autopilot run is hash-for-hash deterministic', stateHash(A) === stateHash(B), `${stateHash(A)} vs ${stateHash(B)}`)
{
    // different seeds give different JSON — the scatter fan is seeded
    const scripted = (seed) => {
        const g = makeGame({ seed })
        for (let i = 0; i < 600; i++) step(g, { right: i % 47 < 42, a: i % 59 < 4 })
        return stateHash(g)
    }
    r.check('same seed replays hash-for-hash', scripted(7) === scripted(7), `${scripted(7)}`)
    r.check('different seeds give different state', scripted(7) !== scripted(8), `${scripted(7)} vs ${scripted(8)}`)
    // the scatter fan itself is seeded — same hit, two seeds, two fans
    const fan = (seed) => {
        const g = makeGame({ seed })
        const tp = thistlePos(g.thistles[0], 0)
        g.player.x = tp.x - 6; g.player.y = tp.y; g.player.grounded = true; g.rings = 6
        for (let i = 0; i < 10; i++) step(g, { right: true })
        return g.scatter.map((s) => `${s.vx.toFixed(3)},${s.vy.toFixed(3)}`).join(';')
    }
    r.check('the scatter fan is seeded — different seeds fan differently', fan(7) !== fan(8) && fan(7).length > 0, fan(7).slice(0, 40))
}

// ---- the sound table -----------------------------------------------------
{
    const want = ['ring', 'scatter', 'jump', 'land', 'hit', 'stomp', 'draft', 'accel', 'loopEnter', 'loopClear', 'loopFail', 'goal', 'death', 'gameOver']
    r.check('SFX carries the hills table', want.every((id) => id in SFX), want.filter((id) => !(id in SFX)).join(',') || 'all present')
    for (const id of want) {
        const recipe = SFX[id]
        const ok = Array.isArray(recipe) && recipe.length > 0 && recipe.every((v) => ['tone', 'sweep', 'noise', 'fanfare', 'death'].includes(v.k))
        r.check(`sound recipe ${id} is a non-empty voice array`, ok)
    }
}

// ---- the attract block ---------------------------------------------------
{
    const jsx = readFileSync('src/games/BlueBlur/index.jsx', 'utf8')
    const block = jsx.slice(jsx.indexOf("{screen === 'attract'"), jsx.indexOf("{screen === 'over'"))
    r.check('attract cycles more than one message', MESSAGES.length >= 2, String(MESSAGES.length))
    r.check('no attract message repeats', new Set(MESSAGES).size === MESSAGES.length)
    r.check('every attract message fits one line', MESSAGES.every((m) => m.length > 0 && m.length <= 52), MESSAGES.map((m) => m.length).join(','))
    r.check('no harness leak in an attract line', !MESSAGES.some((m) => /scripts?\/|\.mjs|audit|autopilot/i.test(m)))
    r.check('the press prompt is short and clear', PRESS.length <= 30 && /ANY KEY/i.test(PRESS), PRESS)
    r.check('exactly one cycling message slot on the attract', (block.match(/<AttractMessage/g) || []).length === 1, `${(block.match(/<AttractMessage/g) || []).length}`)
    r.check('only the press prompt is a raw paragraph (no stacked rules)', (block.match(/<p\b/g) || []).length === 1, `${(block.match(/<p\b/g) || []).length}`)
    r.check('the attract reads copy from the shared module', block.includes('{MESSAGES}'))
    r.check('the press prompt comes from the shared module', block.includes('{PRESS}'))
    r.check('the press prompt blinks', block.includes('animate-pulse'))
    const dim = block.match(/bg-black\/(\d+)/)
    r.check('the demo dims behind the attract text', !!dim && Number(dim[1]) >= 40, dim ? dim[0] : 'no scrim')
}

// ---- the contract surface -------------------------------------------------
{
    const jsx = readFileSync('src/games/BlueBlur/index.jsx', 'utf8')
    r.check('the contract exposes blue-blur with left/right/a', jsx.includes("id: 'blue-blur'") && jsx.includes("buttons: ['left', 'right', 'a']"))
    r.check('contract state reports the seed (determinism law)', jsx.includes('seed: contractSeed'))
    r.check('the contract seeds the sim from the harness seed', jsx.includes('makeGame({ seed: contractSeed })'))
    const fb = jsx.slice(jsx.indexOf('exposeFeedbackState('), jsx.indexOf('return () =>'))
    r.check('feedback state does NOT report the seed (no seed-pinning)', !fb.includes('seed'))
    r.check('the DEV hooks exist for QA bots', jsx.includes('window.__blueblurTest') && jsx.includes('simSleep'))
    r.check('snapshot/restore are wired (the sim is function-free)', jsx.includes('snapshot:') && jsx.includes('restore:'))
}

// ---- the art table --------------------------------------------------------
{
    r.check('textWidth is 6px per glyph minus one', textWidth('BLUE BLUR', 1) === 53, String(textWidth('BLUE BLUR', 1)))
    let drawn = 0
    const rec = new Proxy({}, { get: (t, k) => (k === 'fillRect' ? () => { drawn++ } : () => {}), set: () => true })
    text5(rec, 'A', 0, 0, '#fff', 1)
    r.check('text5 rasterizes the A glyph', drawn === 14, `${drawn} pixels`)
    let threw = false
    const stub = new Proxy({}, {
        get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
        set: () => true,
    })
    try {
        paintWorld(stub, makeGame({ seed: 1 }), 0, 0)
        paintHud(stub, makeGame({ seed: 1 }))
    } catch { threw = true }
    r.check('paintWorld and paintHud survive a headless pass', !threw)
    r.check('paintWorld and paintHud are module functions', typeof paintWorld === 'function' && typeof paintHud === 'function')
}

// ---- corner clearance (#2899): no HUD ink in the reserved corners ----------
{
    // record every rect/arc the HUD paints; the reserved corners are
    // top-left x<78 and top-right x>=294 for rows y<=13
    const rects = []
    const arcs = []
    const rec = new Proxy({}, {
        get: (t, k) => {
            if (k === 'fillRect') return (x, y, w, h) => rects.push({ x, y, w, h })
            if (k === 'arc') return (x, y, rr) => arcs.push({ x, y, rr })
            return () => {}
        },
        set: () => true,
    })
    paintHud(rec, makeGame({ seed: 1 }))
    const bad = [...rects.filter((q) => q.y <= 13 && (q.x < 78 || q.x + q.w > 294)),
        ...arcs.filter((q) => q.y <= 13 && (q.x - q.rr < 78 || q.x + q.rr > 294))]
    r.check('the HUD keeps both reserved corners clear (#2899)', bad.length === 0, JSON.stringify(bad.slice(0, 3)))
}

// ---- mutants: prove the checks can fail ----------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/blueblurcheck.mjs'
    const MUTANTS = [
        ['the loop gate opens below the legal minimum', 'src/games/BlueBlur/sim.js', 'Math.sqrt(4 * LOOP_GRAV * LOOP_R) * 1.02', 'Math.sqrt(4 * LOOP_GRAV * LOOP_R) * 0.9'],
        ['friction never bleeds speed', 'src/games/BlueBlur/sim.js', 'export const FRIC = 0.075', 'export const FRIC = 0'],
        ['slopes stop paying', 'src/games/BlueBlur/sim.js', 'export const SLOPE_G = 1.0', 'export const SLOPE_G = 0'],
        ['rings stop scattering on a hit', 'src/games/BlueBlur/sim.js', 'const n = Math.min(gs.rings, 14)', 'const n = 0'],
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