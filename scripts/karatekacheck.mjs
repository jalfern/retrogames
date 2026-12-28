// karatekacheck — KARATEKA (J. Mechner, 1984) audited in plain Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, no randomness, no DOM),
// so the duel rules, the bridge crumble, the block discipline, the score
// ledger and the two end-states are all provable offline against the SAME
// code the tab runs. Expectations are LITERAL numbers, not the sim's own
// constants — a check that imports the number it audits cannot see the number
// change. The autopilot that drives the attract demo must clear the stage
// with its score ledger recomputed event-by-event from the transcript, and
// every run must be hash-for-hash deterministic.
//
// The bridge itself is a game rule — GAP_START and GAP_RATE grow the gap
// from the near rim toward the player, so the whole game is one discipline:
// get through the duel before the floor gives way.

import {
    makeGame, step, stateHash,
    W, H, GROUND_Y, SPAWN_X, ENEMY_X0, GOAL_X, BRIDGE_X, MOVE_SPEED,
    BANNER_TICKS, GAP_RATE, GAP_START, PLAYER_HP, ENEMY_HP, MOVES,
} from '../src/games/Karateka/sim.js'
import { plan } from '../src/games/Karateka/planner.js'
import { SFX, SFX_IDS } from '../src/games/Karateka/sounds.js'
import { MESSAGES, PRESS } from '../src/games/Karateka/attract.js'
import { text5, textWidth, paintWorld, paintHud } from '../src/games/Karateka/art.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('karatekacheck')

// ---- helpers -----------------------------------------------------------
const toPlay = (gs) => { while (gs.phase === 'banner') step(gs, {}) }

// ---- literal constants (the rules, not the constants) -------------------
r.check('the frame is 320x180 at a 118px bridge deck', W === 320 && H === 180 && GROUND_Y === 118, `${W}x${H} deck=${GROUND_Y}`)
r.check('Akira spawns at x46 with the enforcer at x190', SPAWN_X === 46 && ENEMY_X0 === 190, `spawn=${SPAWN_X} enemy=${ENEMY_X0}`)
r.check('the goal is the far rim at x292, the near rim at x12', GOAL_X === 292 && BRIDGE_X === 12, `goal=${GOAL_X} near=${BRIDGE_X}`)
r.check('one metre of bridge is 1.4px/tick; the gap grows 0.32px/tick', MOVE_SPEED === 1.4 && GAP_RATE === 0.32, `speed=${MOVE_SPEED} rate=${GAP_RATE}`)
r.check('Akira has 3 hp, the enforcer 4', PLAYER_HP === 3 && ENEMY_HP === 4, `player=${PLAYER_HP} enemy=${ENEMY_HP}`)
r.check('the duel needs 60 banner ticks, the bridge starts 6px behind the rim', BANNER_TICKS === 60 && GAP_START === -6, `banner=${BANNER_TICKS} gap=${GAP_START}`)
r.check('punch: fast, 46px reach, 1 dmg', MOVES.punch.windup === 4 && MOVES.punch.active === 2 && MOVES.punch.recover === 12 && MOVES.punch.range === 46 && MOVES.punch.dmg === 1, JSON.stringify(MOVES.punch))
r.check('kick: slower, 58px reach, 2 dmg', MOVES.kick.windup === 9 && MOVES.kick.active === 2 && MOVES.kick.recover === 18 && MOVES.kick.range === 58 && MOVES.kick.dmg === 2, JSON.stringify(MOVES.kick))
r.check('throw: clinch range, 3 dmg', MOVES.throw.windup === 7 && MOVES.throw.active === 2 && MOVES.throw.recover === 20 && MOVES.throw.range === 30 && MOVES.throw.dmg === 3, JSON.stringify(MOVES.throw))

// ---- banner + rules ------------------------------------------------------
{
    const gs = makeGame()
    r.check('the stage opens on the banner with 60 ticks of play left', gs.phase === 'banner' && gs.phaseT === 60 && gs.tick === 0, `phase=${gs.phase} phaseT=${gs.phaseT}`)
    toPlay(gs)
    r.check('60 ticks later the banner is over and play is live', gs.phase === 'play' && gs.tick === 60, `tick=${gs.tick}`)
    r.check('the gap starts 6px behind the rim at the top of play', gs.gapX <= -5, `gap=${gs.gapX}`)
}

// the duel: punch lands at 1 dmg, whiff feeds the enemy, block eats the swing
function strikeOnce(move, dx, range) {
    const gs = makeGame()
    toPlay(gs)
    gs.enemy.x = gs.player.x + dx
    for (let i = 0; i < 40; i++) {
        step(gs, { [move]: true })
        if (gs.events.some((e) => e.t === 'hit' || e.t === 'whiff')) break
    }
    const hit = gs.events.some((e) => e.t === 'hit' && e.how === move)
    const whiff = gs.events.some((e) => e.t === 'whiff' && e.how === move)
    return { gs, hit, whiff }
}
{
    const { gs, hit } = strikeOnce('punch', 30)
    r.check('a punch in range lands and drops the enforcer by 1', hit && gs.enemy.hp === 3, `hp=${gs.enemy.hp}`)
}
{
    const { gs, hit } = strikeOnce('kick', 40)
    r.check('a kick in range lands and drops the enforcer by 2', hit && gs.enemy.hp === 2, `hp=${gs.enemy.hp}`)
}
{
    const { gs, hit } = strikeOnce('throw', 20, 30)
    r.check('a throw in clinch range lands and drops the enforcer by 3', hit && gs.enemy.hp === 1, `hp=${gs.enemy.hp}`)
}
{
    const { gs, whiff } = strikeOnce('punch', 60)
    r.check('a punch out of reach whiffs and feeds the enforcer rhythm', whiff && gs.enemy.eager === 2, `eager=${gs.enemy.eager}`)
}
{
    const gs = makeGame()
    toPlay(gs)
    gs.enemy.x = gs.player.x + 30
    gs.enemy.state = 'telegraph'
    gs.enemy.stateT = 8
    const started = gs.player.hp
    for (let i = 0; i < 12; i++) step(gs, { block: true })
    r.check('a held guard eats the swing — no damage, blocked event', gs.player.hp === started && gs.events.some((e) => e.t === 'blocked'), `hp=${gs.player.hp} events=${gs.events.map((e) => e.t).join(',')}`)
}
{
    // the enforcer lands on an open guard and takes 1 hp
    const gs = makeGame()
    toPlay(gs)
    gs.enemy.x = gs.player.x + 30
    gs.enemy.state = 'telegraph'
    gs.enemy.stateT = 8
    const started = gs.player.hp
    for (let i = 0; i < 12; i++) step(gs, {})
    r.check('an open guard eats one hp', gs.player.hp === started - 1 && gs.events.some((e) => e.t === 'hurt'), `hp=${gs.player.hp}`)
}
{
    // a falling Akira: the bridge reaches the player's feet
    const gs = makeGame()
    toPlay(gs)
    gs.player.x = 20
    for (let i = 0; i < 200 && !gs.end; i++) step(gs, {})
    r.check('the gap catches the feet — the fall is total, with a fell event', gs.end && gs.end.reason === 'fell' && gs.events.some((e) => e.t === 'fell') && gs.phase === 'lost', `end=${JSON.stringify(gs.end)}`)
}
{
    // death by beatdown: the enforcer drops Akira
    const gs = makeGame()
    toPlay(gs)
    gs.player.hp = 1
    gs.enemy.x = gs.player.x + 30
    gs.enemy.state = 'telegraph'
    gs.enemy.stateT = 8
    for (let i = 0; i < 12 && !gs.end; i++) step(gs, {})
    r.check('the last swing drops him — end reason hurt, phase lost', gs.end && gs.end.reason === 'hurt' && gs.player.hp === 0, `end=${JSON.stringify(gs.end)}`)
}

// ---- bodies are bodies (#12031 scout round 1) ----------------------------
{
    // The spacing law, literal: two living fighters never close within 16px,
    // and the simplest player input in the game — hold right — must not be
    // able to phase Akira through the enforcer (it could, and the two gis
    // rendered as one fused mass on a bridge with the fall on both sides).
    const gs = makeGame()
    toPlay(gs)
    let minD = Infinity
    let crossed = false
    for (let t = 0; t < 240 && gs.phase === 'play'; t++) {
        step(gs, { right: true })
        const d = Math.abs(gs.enemy.x - gs.player.x)
        if (d < minD) minD = d
        if (gs.player.x > gs.enemy.x) crossed = true
    }
    r.check('the enforcer is a body — holding right never crosses him', !crossed, `crossed=${crossed} pX=${gs.player.x.toFixed(1)} eX=${gs.enemy.x.toFixed(1)}`)
    r.check('the fighters keep 16px of air between living bodies', minD >= 16 - 1e-9, `minD=${minD.toFixed(2)}`)
}
{
    // A downed enforcer is NOT a wall: the win walk must step over the body
    // and reach the far ledge (the clamp skips downed states on purpose).
    const gs = makeGame()
    toPlay(gs)
    gs.enemy.hp = 0
    gs.enemy.state = 'downed'
    gs.enemy.x = 200
    gs.player.x = 190
    for (let t = 0; t < 200 && gs.phase === 'play'; t++) step(gs, { right: true })
    r.check('a downed body does not block the win walk', gs.phase === 'won' || gs.player.x > 200, `phase=${gs.phase} pX=${gs.player.x.toFixed(1)}`)
}

// ---- the pinned voices that never sounded (#12075) -------------------------
{
    const gs = makeGame()
    r.check('the stage opens with the banner voice queued — no silence over THE COLLAPSING BRIDGE',
        gs.events.some((e) => e.t === 'banner'), `events=${JSON.stringify(gs.events)}`)
}
{
    // both loss paths ring the dirge: the fall and the beatdown
    const gs = makeGame()
    toPlay(gs)
    gs.player.x = 20
    for (let i = 0; i < 200 && !gs.end; i++) step(gs, {})
    r.check('the fall rings the death dirge — a lost event under reason fell',
        gs.events.some((e) => e.t === 'lost' && e.reason === 'fell'), `events=${gs.events.map((e) => e.t).join(',')}`)
}
{
    const gs = makeGame()
    toPlay(gs)
    gs.player.hp = 1
    gs.enemy.x = gs.player.x + 30
    gs.enemy.state = 'telegraph'
    gs.enemy.stateT = 8
    for (let i = 0; i < 12 && !gs.end; i++) step(gs, {})
    r.check('the beatdown rings the death dirge — a lost event under reason hurt',
        gs.events.some((e) => e.t === 'lost' && e.reason === 'hurt'), `events=${gs.events.map((e) => e.t).join(',')}`)
}

// ---- the body goes with the bridge (#12075) --------------------------------
{
    // A downed enforcer whose deck gives way falls into the gorge — the hover
    // over the void is gone, and the body's fall does not revoke the win.
    const gs = makeGame()
    toPlay(gs)
    gs.enemy.hp = 0
    gs.enemy.state = 'downed'
    gs.enemy.x = 200
    gs.player.x = 260                      // the far side of the body: the win-walk landing
    for (let t = 0; t < 100; t++) step(gs, {})
    r.check('the body holds its deck until the gap reaches it', !gs.enemy.falling && gs.enemy.fallY === 0, `falling=${gs.enemy.falling}`)
    let fallTick = -1
    for (let t = 0; t < 600 && gs.phase === 'play'; t++) {
        step(gs, {})
        if (gs.enemy.falling && fallTick < 0) fallTick = gs.tick
    }
    r.check('the collapsing edge takes the deck under the body — it starts to fall',
        fallTick > 0 && gs.enemy.falling, `fallTick=${fallTick} gapX=${gs.gapX.toFixed(1)}`)
    r.check('the bodyfall is announced exactly once',
        gs.events.filter((e) => e.t === 'bodyfall').length === 1, `${gs.events.filter((e) => e.t === 'bodyfall').length} bodyfall events`)
    r.check('the fallen body sinks below the deck into the gorge', gs.enemy.fallY > 20, `fallY=${gs.enemy.fallY.toFixed(1)}`)
    r.check('the duel lives on while the body falls — phase still play, no end',
        gs.phase === 'play' && !gs.end, `phase=${gs.phase}`)
    gs.player.x = GOAL_X
    step(gs, {})
    r.check('the far ledge is still reachable after the body falls', gs.phase === 'won' && gs.end.reason === 'goal', `phase=${gs.phase}`)
}

// ---- the autopilot: the win, the ledger, determinism -------------------
function autopilot(maxTicks = 60 * 60) {
    const gs = makeGame()
    let ledger = 0
    for (let i = 0; i < maxTicks; i++) {
        step(gs, plan(gs))
        for (const e of gs.events.splice(0)) {
            if (e.t === 'hit') ledger += MOVES[e.how].dmg * 100
        }
        if (gs.end) break
    }
    return { gs, ledger }
}
const A = autopilot()
const B = autopilot()
r.check('the autopilot reaches the far ledge — the duel is winnable', A.gs.phase === 'won' && A.gs.end.reason === 'goal', `phase=${A.gs.phase} tick=${A.gs.tick}`)
r.check('the autopilot plays out in 366 ticks', A.gs.tick === 366, `tick=${A.gs.tick}`)
r.check('the autopilot scores 1400 — 400 from hits, 1000 from the gate', A.gs.score === 1400, `score=${A.gs.score}`)
r.check('the ledger recomputes the final score event-by-event', A.ledger + 1000 === A.gs.score, `ledger=${A.ledger} score=${A.gs.score}`)
r.check('the autopilot run is hash-for-hash deterministic', stateHash(A.gs) === stateHash(B.gs), `${stateHash(A.gs)} vs ${stateHash(B.gs)}`)
r.check('the autopilot wins without the gap reaching the feet', A.gs.gapX < A.gs.player.x, `gap=${Math.round(A.gs.gapX)} px=${Math.round(A.gs.player.x)}`)

// ---- the sound table -----------------------------------------------------
{
    const want = ['punch', 'kick', 'throw', 'block', 'whiff', 'ko', 'hurt', 'fall', 'win', 'lose', 'banner']
    r.check('SFX carries the duel table', want.every((id) => id in SFX) && SFX_IDS.length === want.length, `${SFX_IDS.length} ids`)
    for (const id of want) {
        const recipe = SFX[id]
        const ok = Array.isArray(recipe) && recipe.length > 0 && recipe.every((v) => ['tone', 'sweep', 'noise', 'fanfare', 'death'].includes(v.k) && typeof v.d !== 'undefined' || v.k === 'fanfare' || v.k === 'death')
        r.check(`sound recipe ${id} is a non-empty voice array`, ok)
    }
}

// ---- the attract block ---------------------------------------------------
{
    const jsx = readFileSync('src/games/Karateka/index.jsx', 'utf8')
    const block = jsx.slice(jsx.indexOf("{screen === 'attract'"), jsx.indexOf("{screen === 'over'"))
    r.check('attract cycles more than one message', MESSAGES.length >= 2, String(MESSAGES.length))
    r.check('no attract message repeats', new Set(MESSAGES).size === MESSAGES.length)
    r.check('every attract message fits one line', MESSAGES.every((m) => m.length > 0 && m.length <= 44), MESSAGES.map((m) => m.length).join(','))
    r.check('no harness leak in an attract line', !MESSAGES.some((m) => /scripts?\/|\.mjs|audit|autopilot/i.test(m)))
    r.check('the press prompt is short and clear', PRESS.length <= 24 && /ANY KEY/i.test(PRESS), PRESS)
    r.check('exactly one cycling message slot on the attract', (block.match(/<AttractMessage/g) || []).length === 1, `${(block.match(/<AttractMessage/g) || []).length}`)
    r.check('only the press prompt is a raw paragraph (no stacked rules)', (block.match(/<p\b/g) || []).length === 1, `${(block.match(/<p\b/g) || []).length}`)
    r.check('the attract reads copy from the shared module', block.includes('{MESSAGES}'))
    r.check('the press prompt comes from the shared module', block.includes('{PRESS}'))
    r.check('the press prompt blinks', block.includes('animate-pulse'))
    const dim = block.match(/bg-black\/(\d+)/)
    r.check('the demo dims behind the attract text', !!dim && Number(dim[1]) >= 40, dim ? dim[0] : 'no scrim')
}

// ---- the art table --------------------------------------------------------
{
    r.check('textWidth is 6px per glyph minus one', textWidth('KARATEKA', 1) === 47, String(textWidth('KARATEKA', 1)))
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
        paintWorld(stub, makeGame(), 0)
        paintHud(stub, makeGame(), 0)
    } catch { threw = true }
    r.check('paintWorld and paintHud survive a headless pass', !threw)
    r.check('paintWorld and paintHud are module functions', typeof paintWorld === 'function' && typeof paintHud === 'function')
}

// ---- mutants: prove the checks can fail ----------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/karatekacheck.mjs'
    const MUTANTS = [
        ['the bridge crumbles 3x faster (gap 0.95 px/tick)', 'src/games/Karateka/sim.js', 'GAP_RATE = 0.32', 'GAP_RATE = 0.95'],
        ['the enforcer defends at 2 hp', 'src/games/Karateka/sim.js', 'export const ENEMY_HP = 4', 'export const ENEMY_HP = 2'],
        ['the goal shrinks to mid-bridge', 'src/games/Karateka/sim.js', 'export const GOAL_X = 292', 'export const GOAL_X = 140'],
        ['the gate bonus vanishes', 'src/games/Karateka/sim.js', 'gs.score += 1000', 'gs.score += 0'],
        // #12075: the three fixes must stay fixed
        ['the KO body hovers again — the gap never takes it', 'src/games/Karateka/sim.js', 'gs.gapX >= e.x) {', 'gs.gapX >= e.x + 9999) {'],
        ['the death dirge never rings under the over card', 'src/games/Karateka/sim.js', "gs.events.push({ t: 'lost', reason: 'hurt' })", "gs.events.push({ t: 'lostx', reason: 'hurt' })"],
        ['the stage opens in silence — the banner voice never queues', 'src/games/Karateka/sim.js', 'events: [{ t: \'banner\' }],', 'events: [],'],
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
