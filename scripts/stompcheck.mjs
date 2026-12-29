// stompcheck — STOMPTOWN audited in plain Node, no browser.
//
// sim.js + planner.js are pure (zero DOM, zero Math.random), so the tower-crash
// economy, the window loot table, the wall climb, the revert-and-blimp rescue,
// the lives ledger and the twelve-city tour are all provable offline against the
// SAME code the tab runs. Expectations are LITERAL numbers, not the sim's own
// constants — a check that imports the number it audits cannot see it change
// (the TETRIS lesson). The pilot here is planner.js (the attract brain); the
// tour must be won under it with ONE fewer life than dealt (the slack rule),
// hash-for-hash deterministic (#494). And #3094's ownership law is pinned: no
// name, character or credit of the 1986 original may appear anywhere we ship.
//
//   npm run stompcheck            rules + loot statistics + pilot tour + pins
//   node scripts/stompcheck.mjs --mutate   prove the pins can feel pain

import {
    makeGame, step, stateHash, buildingsLeft, cityName, damagePlayer, buildCity,
    MONSTERS, MONSTER_KEYS, MONSTER_RULES,
    W, GROUND, DAYS, grabbableCar,
} from '../src/games/Stomptown/sim.js'
import { plan } from '../src/games/Stomptown/planner.js'
import { MESSAGES, PRESS } from '../src/games/Stomptown/attract.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const SELF = fileURLToPath(import.meta.url)
const ROOT = path.join(path.dirname(SELF), '..')
const GAME = path.join(ROOT, 'src/games/Stomptown')
const SIMF = path.join(GAME, 'sim.js')
const JX = path.join(GAME, 'index.jsx')
const MF = path.join(GAME, 'attract.js')
const REG = path.join(ROOT, 'src/config/games.js')
const CONTRACT = path.join(ROOT, 'scripts/lib/contractGames.mjs')
const PKG = path.join(ROOT, 'package.json')

const r = new Report('stompcheck')
r.info('boot', 'sim.js + planner.js imported in Node, zero DOM, zero Math.random')

const play = (gs, input = {}) => step(gs, input)
const clearEv = (gs) => { const out = [...gs.events]; gs.events.length = 0; return out }
const until = (gs, cond, max = 900, stepFn) => { let n = 0; while (!cond() && n < max) { (stepFn || play)(gs); n++ } return n }
const disarm = (gs) => { gs.tanks.length = 0; gs.cars.length = 0; gs.helicopters.length = 0; gs.bullets.length = 0 }
// scatter the civilians to the boulevard edges so a proof never scores by accident
// (kills lift the combo, and a combo would scale the very numbers we pin)
const isolate = (gs) => { disarm(gs); gs.civilians.forEach((c, i) => { c.x = i % 2 ? 60 : gs.cityLen - 60 }) }
const CLEAR_T = 144   // literal: the CITY CLEARED banner is 2.4 s at 60 Hz
const sideOf = (gs, b, side) => {
    const p = gs.player
    p.climb = null; p.climbSide = 0
    p.x = side === -1 ? b.x - p.w / 2 - 1 : b.x + b.w + p.w / 2 + 1
    p.y = GROUND; p.vx = 0; p.vy = 0; p.onGround = true
    p.facing = -side
}

// ------------------------------------------------------------- opening ----
{
    const gs = makeGame({ seed: 1 })
    r.check('a fresh tour opens on day 1 in Peoria with 3 lives and full health',
        gs.day === 1 && gs.cityIndex === 0 && gs.lives === 3 && gs.player.hp === 100 && !gs.end)
    r.check('the map is our own route: Peoria first, Dallas twelfth, Chicago second',
        cityName(0) === 'PEORIA, IL' && cityName(1) === 'CHICAGO, IL' && cityName(11) === 'DALLAS, TX')
    r.check('day 1 deals 9 towers, 8 civilians, 1 tank, 3 cars, 1 chopper',
        buildingsLeft(gs) === 9 && gs.civilians.length === 8 && gs.tanks.length === 1 && gs.cars.length === 3 && gs.helicopters.length === 1,
        `b=${buildingsLeft(gs)} c=${gs.civilians.length} t=${gs.tanks.length} v=${gs.cars.length} h=${gs.helicopters.length}`)
    r.check('the boulevard is longer than the screen', gs.cityLen > W, `cityLen=${gs.cityLen}`)
    r.check('the sim and the pilot never touch Math.random (seeded rng only)',
        !/Math\.random\s*\(/.test(readFileSync(SIMF, 'utf8')) && !/Math\.random\s*\(/.test(readFileSync(path.join(GAME, 'planner.js'), 'utf8')))
}

// --------------------------------------------------- ownership law #3094 ----
{
    const law = /rampage|bally|midway|george|lizzie|ralph/i
    const files = ['sim.js', 'planner.js', 'attract.js', 'art.js', 'index.jsx']
    let clean = true
    for (const f of files) {
        const m = readFileSync(path.join(GAME, f), 'utf8').match(law)
        if (m) { clean = false; r.info('ownership leak', `${f}: “${m[0]}”`) }
    }
    r.check('no name, character or studio of the 1986 original ships in our code', clean)
    const regSrc = readFileSync(REG, 'utf8')
    r.check('the registry sells the title under its own name', /label:\s*'STOMPTOWN'/.test(regSrc) && /path:\s*'\/stomptown'/.test(regSrc))
    const regBlock = regSrc.slice(regSrc.indexOf('path: \'/stomptown\'') - 400, regSrc.indexOf('path: \'/stomptown\'') + 6000)
    r.check('the pitch promises our cast, not theirs', /GROG the ape/.test(regBlock) && /ZARRA the reptile/.test(regBlock) && /FENRIS the werewolf/.test(regBlock) && !law.test(regBlock))
    r.check('the contract roster carries stomptown at /stomptown',
        /id:\s*'stomptown'/.test(readFileSync(CONTRACT, 'utf8')) && /path:\s*'\/stomptown'/.test(readFileSync(CONTRACT, 'utf8')))
    r.check('npm run stompcheck is wired', /"stompcheck":\s*"node scripts\/stompcheck\.mjs"/.test(readFileSync(PKG, 'utf8')))
}

// --------------------------------------------- facade texture, ART.md §3 ----
// #6307 ranked item 2: the masonry on the closest facades was dark-on-dark
// (0.32 black mortar, 0.05 specks) and vanished at scale 1. The texture must
// carry light strokes to read on the near-black facade — and still keep its
// dark shadow courses, so it stays a bevel and not a white grid.
{
    const m = readFileSync(path.join(GAME, 'art.js'), 'utf8').match(/function masonry\([\s\S]*?\n\}/)
    const alphas = (re) => (m ? [...m[0].matchAll(re)].map((g) => parseFloat(g[1])) : [])
    const dark = alphas(/rgba\(0,0,0,([0-9.]+)\)/g)
    const light = alphas(/rgba\(255,255,255,([0-9.]+)\)/g)
    r.check('facade masonry carries light strokes readable at scale 1 (>= 0.07 alpha)',
        m !== null && Math.max(0, ...light) >= 0.07,
        m ? `light alphas: ${light.join(', ')}` : 'masonry() not found in art.js')
    r.check('masonry keeps dark shadow courses (bevel, not a white grid)',
        m !== null && Math.max(0, ...dark) >= 0.25,
        m ? `dark alphas: ${dark.join(', ')}` : 'masonry() not found in art.js')
}

// ------------------------------------------ skyline depth, ART.md MODERN ----
// #6307 ranked item 3: the parallax rows were flat single-value masses — the
// FAR row even darker than MID, inverting aerial perspective — so adjacent
// towers merged into one silhouette band. Each row must now wash toward the
// horizon haze by its depth (FAR deeper than MID), with per-tower jitter.
{
    const row = readFileSync(path.join(GAME, 'art.js'), 'utf8').match(/function drawSkylineRow\([\s\S]*?\n\}/)
    r.check('drawSkylineRow washes toward the horizon haze (aerial perspective)',
        row !== null && /hexA\(haze,/.test(row[0]),
        row !== null ? 'haze wash present' : 'drawSkylineRow() not found in art.js')
    const calls = [...readFileSync(JX, 'utf8').matchAll(/drawSkylineRow\(ctx, (FAR|MID),.*$/gm)]
        .map((m) => ({ row: m[1], d: parseFloat((m[0].match(/([0-9.]+)\)\s*$/) || [])[1]) }))
    const far = calls.find((c) => c.row === 'FAR')
    const mid = calls.find((c) => c.row === 'MID')
    r.check('FAR skyline row washes deeper than MID (bands stack by value)',
        far && mid && far.d > mid.d && mid.d > 0,
        `far=${far && far.d} mid=${mid && mid.d}`)
}

// ------------------------------------------ lift-moment payoff, ART.md ----
// #6307 FORGE-a addendum item 1: the sim pushes { t: 'lift' } when the gondola
// reaches the street, but the renderer consumed nothing — the rescue's payoff
// beat was silent on the wire (no wash, no cue). The consumer must throw a
// rotor wash at street level and sound a cue that climbs: the hoist reads
// upward, unlike revert's falling sweep.
{
    const jx = readFileSync(JX, 'utf8')
    const liftCase = (jx.match(/case 'lift':([^\n]*)/) || [])[1]
    r.check('the lift moment throws a rotor wash (payoff beat is seen, not silent)',
        liftCase !== undefined && /rotorWash\(/.test(liftCase),
        liftCase !== undefined ? liftCase.trim() : "no case 'lift' in index.jsx")
    const sfxLift = (jx.match(/lift\(\) \{([^}]*)\}/) || [])[1]
    const climb = sfxLift && sfxLift.match(/sweep\(\s*([0-9.]+),\s*([0-9.]+)/)
    r.check('the lift cue climbs (hoist reads upward, distinct from revert\'s fall)',
        climb !== undefined && Number(climb[1]) < Number(climb[2]) && /nzs\(/.test(sfxLift),
        climb ? `sweep ${climb[1]}→${climb[2]}` : 'no lift() sfx in index.jsx')
}

// ---------------------------------------------------------- attract copy ----
{
    r.check('attract lines stay short (<= 44 chars)', MESSAGES.every((m) => m.length <= 44), `longest=${Math.max(...MESSAGES.map((m) => m.length))}`)
    r.check('no attract line leaks the harness', !MESSAGES.some((m) => /stompcheck|\.mjs|sim\.js|planner|seed/i.test(m)))
    r.check('the press prompt asks for any key', /ANY KEY/.test(PRESS) && PRESS.length <= 24)
    const jx = readFileSync(JX, 'utf8')
    const a0 = jx.indexOf("screen === 'attract' &&")
    const a1 = jx.indexOf("screen === 'over' &&")
    const block = jx.slice(a0, a1)
    r.check('only the press prompt is a raw paragraph (no stacked rules)', (block.match(/<p\b/g) || []).length === 1, `${(block.match(/<p\b/g) || []).length}`)
    r.check('the attract reads copy from the shared module', block.includes('{MESSAGES}'))
    r.check('the press prompt comes from the shared module', block.includes('{PRESS}'))
    r.check('the press prompt blinks', block.includes('animate-pulse'))
    const dim = block.match(/bg-black\/(\d+)/)
    r.check('the demo dims behind the attract text', !!dim && Number(dim[1]) >= 40, dim ? dim[0] : 'no scrim')
    r.check('the attract drives the same autopilot the harness grades', /step\(demo, plan\(demo\)\)/.test(jx))
    r.check('the pad carries PUNCH and a second EAT action',
        /aLabel:\s*'PUNCH'/.test(readFileSync(REG, 'utf8')) && /label:\s*'EAT',\s*code:\s*'KeyB'/.test(jx))
}

// ------------------------------------------------ tower crash + 300 pts ----
const flatten = (gs) => {
    let guard = 0
    while (buildingsLeft(gs) && guard++ < 40000) {
        const b = gs.buildings.find((x) => x.alive && !x.crumbling)
        if (b) sideOf(gs, b, gs.player.x <= b.x + b.w / 2 ? -1 : 1)
        play(gs, b ? { a: gs.tick % 2 === 0 } : {})
    }
    until(gs, () => gs.state === 'clear', 20)
}

{
    const gs = makeGame({ seed: 7 })
    disarm(gs)
    isolate(gs)   // civilians to the boulevard edges: a punched bystander would lift the combo off the literal 300
    clearEv(gs)
    const b = gs.buildings[0]
    // the punch-count proof needs a pure hp stream: pre-shattered windows roll
    // no loot, so no BOMB stun can swallow a press mid-count (stompcheck's
    // count only trusts lands)
    b.wins.forEach((w) => { w.shattered = true })
    sideOf(gs, b, -1)
    let hits = 0, press = false
    while (b.alive && b.crumbling === 0 && hits < 400) { press = !press; play(gs, { a: press }); if (press) hits++ }
    r.check('GROG, THE BREAKER: a punch costs a tower 2 hp — this 12 hp tower falls in 6 punches (#6376)',
        b.maxhp === 12 && hits === 6 && b.crumbling > 0, `maxhp=${b.maxhp} hits=${hits}`)
    const evs = []
    until(gs, () => !b.alive, 90); evs.push(...clearEv(gs))
    r.check('the falling tower flattens into rubble and reports landed', !b.alive && b.crumbling === 0 && gs.rubbles.length === 1 && evs.some((e) => e.t === 'landed'))
    r.check('the crash pays a literal 300', evs.some((e) => e.t === 'points' && e.pts === 300), evs.filter((e) => e.t === 'points').map((e) => e.pts).join('+'))
    r.check('a razed city trips CITY CLEARED and banks a literal 1000', (() => {
        const gs2 = makeGame({ seed: 9 }); isolate(gs2); clearEv(gs2)
        flatten(gs2)
        return gs2.state === 'clear' && clearEv(gs2).some((e) => e.t === 'points' && e.pts === 1000)
    })())
}

// --------------------------------------- the roster is not cosmetic (#6376) ----
// One signature rule per monster, pinned with literal numbers (the TETRIS
// lesson): GROG's punch costs a tower 2, ZARRA's meal heals 24, FENRIS
// frenzies at hp<=40 into x1.35 walk and climb. The rates are literals too:
// MOVE = 330/60 = 5.5 px/tick (frenzy 7.425), CLIMB_V = 195/60 = 3.25
// (frenzy 4.3875).
{
    // the same tower, counted per monster: seed 7's first tower has maxhp 12
    const punchCount = (monster) => {
        const gs = makeGame({ seed: 7, monster })
        disarm(gs); isolate(gs); clearEv(gs)
        const b = gs.buildings[0]
        b.wins.forEach((w) => { w.shattered = true })   // pure hp stream: no loot roll, no BOMB stun mid-count
        sideOf(gs, b, -1)
        let hits = 0, press = false
        while (b.alive && b.crumbling === 0 && hits < 400) { press = !press; play(gs, { a: press }); if (press) hits++ }
        return { hits, maxhp: b.maxhp }
    }
    const zz = punchCount('zarra'), zf = punchCount('fenris')
    r.check('ZARRA and FENRIS land 1 per punch — the same 12 hp tower takes all 12 (#6376)',
        zz.maxhp === 12 && zz.hits === 12 && zf.maxhp === 12 && zf.hits === 12,
        `zarra=${zz.hits}/${zz.maxhp} fenris=${zf.hits}/${zf.maxhp}`)

    // ZARRA, THE RIPSAW: the meal heal, measured off the same setup as the
    // grog 60->76 pin above — hers must read 60 -> 84.
    {
        const gs = makeGame({ seed: 2, monster: 'zarra' }); disarm(gs)
        gs.player.hp = 60; gs.combo = 1; gs.comboT = 0
        const c = gs.civilians[0]
        gs.civilians.forEach((cc, i) => { if (i !== 0) cc.x = c.x > gs.cityLen / 2 ? 60 : gs.cityLen - 60 })
        gs.player.x = c.x
        clearEv(gs)
        play(gs, { b: true })
        r.check('ZARRA, THE RIPSAW: her meal heals 24 — 60 climbs to 84, not 76 (#6376)',
            gs.player.hp === 84, `hp=${gs.player.hp}`)
    }

    // FENRIS, THE MOONFANG: the frenzy, at the literal boundary and in the
    // literal rates. Walk runs left from the spawn (x 140) into clear street;
    // the climb grabs seed 3's first facade and holds UP.
    {
        const walk10 = (monster, hp) => {
            const gs = makeGame({ seed: 3, monster }); isolate(gs)
            gs.player.hp = hp
            const x0 = gs.player.x
            for (let i = 0; i < 10; i++) play(gs, { left: true })
            return gs.player.x - x0
        }
        const dF = walk10('fenris', 40), d41 = walk10('fenris', 41), dG = walk10('grog', 40)
        r.check('FENRIS, THE MOONFANG: frenzy at hp<=40 — 74.25 px in 10 ticks, not 55 (#6376)',
            Math.abs(dF + 74.25) < 1e-6, `dx=${dF}`)
        r.check('the frenzy threshold is literal: at hp 41 the wolf walks the standard 55',
            Math.abs(d41 + 55) < 1e-6, `dx=${d41}`)
        r.check('frenzy is the wolf\'s alone: GROG at hp 40 still walks 55',
            Math.abs(dG + 55) < 1e-6, `dx=${dG}`)
        const climb10 = (monster, hp) => {
            const gs = makeGame({ seed: 3, monster }); isolate(gs)
            gs.player.hp = hp
            const b = gs.buildings[0]
            sideOf(gs, b, -1)
            play(gs, { up: true })   // the grab tick takes hold of the wall — no vertical move
            const y0 = gs.player.y
            for (let i = 0; i < 10; i++) play(gs, { up: true })
            return y0 - gs.player.y
        }
        const cF = climb10('fenris', 40), c41 = climb10('fenris', 41)
        r.check('the frenzied wolf scales the facade at 4.3875 px/tick — 43.875 in 10 (#6376)',
            Math.abs(cF - 43.875) < 1e-6, `drop=${cF}`)
        r.check('at hp 41 the climb is the standard 3.25 px/tick — 32.5 in 10',
            Math.abs(c41 - 32.5) < 1e-6, `drop=${c41}`)
    }

    // the structural law: no monster may be a cosmetic member
    r.check('every monster carries a rule set and a select-screen power line (#6376)',
        MONSTER_KEYS.every((k) => !!MONSTER_RULES[k]) &&
        MONSTER_KEYS.every((k) => typeof MONSTERS[k].power === 'string' && MONSTERS[k].power.length > 0) &&
        /MONSTERS\[k\]\.power/.test(readFileSync(JX, 'utf8')),
        MONSTER_KEYS.map((k) => `${k}:${!!MONSTER_RULES[k]}`).join(' '))
}

// --------------------------------------------------- the new-day ledger ----
{
    const gs = makeGame({ seed: 9 }); isolate(gs)
    flatten(gs)
    r.check('clearing banks 1000 on the board before dawn', gs.score >= 1000, `score=${gs.score}`)
    until(gs, () => gs.state === 'play' && gs.day === 2, 200)
    r.check('dawn rolls a fresh map: day 2 is Chicago with 10 towers',
        gs.day === 2 && cityName(gs.cityIndex) === 'CHICAGO, IL' && buildingsLeft(gs) === 10, `b=${buildingsLeft(gs)}`)
    r.check('the morning papers print a fresh giant (+1 life)', gs.lives === 4)
    r.check('the new day arms the blimp rewind with a fresh dawn score', gs.dayStartScore === gs.score, `dawn=${gs.dayStartScore}`)
    r.check('the tour gets harder every dawn (day 3 brings 2 tanks)', (() => {
        const gs3 = makeGame({ seed: 3 }); gs3.day = 3; buildCity(gs3)
        return gs3.tanks.length === 2 && gs3.civilians.length === 10 && buildingsLeft(gs3) === 10
    })(), 'day 3: 2 tanks, 10 civilians')
    {
        const gs6 = makeGame({ seed: 9, lives: 6 }); isolate(gs6)
        flatten(gs6); until(gs6, () => gs6.day === 2, 200)
        r.check('lives cap at six, no matter how many dawns', gs6.lives === 6, `lives=${gs6.lives}`)
    }
    {
        const gsw = makeGame({ seed: 5 }); isolate(gsw)
        gsw.day = DAYS
        flatten(gsw)
        until(gsw, () => gsw.end, CLEAR_T + 10)
        r.check('clearing the twelfth city wins the whole tour', gsw.end === 'won' && gsw.won === true)
    }
}

// --------------------------------------------- the blimp rescue (#spec) ----
{
    const gs = makeGame({ seed: 3 }); disarm(gs)
    // bank a first kill so the rewind has something to take away
    const b0 = gs.buildings[0]
    sideOf(gs, b0, -1)
    let n = 0
    while (b0.crumbling === 0 && n++ < 400) play(gs, { a: gs.tick % 2 === 0 })
    until(gs, () => !b0.alive, 90)
    r.check('the giant scores before it dies (the rewind has prey)', gs.score > 300, `score=${gs.score}`)
    clearEv(gs)
    gs.player.invuln = 0
    damagePlayer(gs, 999)
    const revEvs0 = clearEv(gs)
    r.check('an empty bar costs one life and shrinks the giant to human',
        gs.lives === 2 && gs.player.reverting && gs.player.revertPhase === 'walk' && revEvs0.some((e) => e.t === 'revert'))
    const phases = []
    const revEvs = []
    let guard = 0
    while (gs.player.reverting && guard++ < 2500) {
        const ph = gs.player.revertPhase
        if (ph && phases[phases.length - 1] !== ph) phases.push(ph)
        play(gs); revEvs.push(...clearEv(gs))
    }
    r.check('the news blimp walks in, descends, lifts and drops the giant back',
        JSON.stringify(phases) === JSON.stringify(['walk', 'blimp_in', 'descend', 'carry']), phases.join(' > '))
    r.check('the rescue tells its story in events (revert, blimp_in, lift, back)',
        revEvs.some((e) => e.t === 'blimp_in') && revEvs.some((e) => e.t === 'lift') && revEvs.some((e) => e.t === 'back'))
    r.check('the giant is back on the boulevard at full power', gs.player.hp === 100 && gs.player.onGround && !gs.player.reverting)
    r.check('the day\'s score unwinds to dawn', gs.score === gs.dayStartScore, `score=${gs.score} dawn=${gs.dayStartScore}`)
    r.check('mercy shields the drop (>= 100 ticks of invulnerability)', gs.player.invuln >= 100, `invuln=${gs.player.invuln}`)
    r.check('the blimp drifts off frame after the drop, and no extra life is spent', !!gs.blimpOut && gs.lives === 2)
}

// ------------------------------- the rescue is local (#6338) ----
// The old sim flew the blimp to a fixed x=160 corner: a right-half giant was
// hauled 4 000+ px home while the camera whipped across a razed city to an
// empty street corner. The blimp now enters ahead of the fleeing human and
// tracks them — the lift happens OVER the human, the drop lands where they fell.
{
    const gs = makeGame({ seed: 3 }); disarm(gs)
    const deathX = gs.cityLen - 600            // right half, far from any corner
    gs.player.x = deathX
    gs.player.invuln = 0
    damagePlayer(gs, 999)
    let guard = 0, interceptGap = null
    while (gs.player.reverting && guard++ < 2500) {
        const p = gs.player
        if (p.revertPhase === 'descend' && interceptGap === null) interceptGap = Math.abs(p.blimp.x - p.humanX)
        play(gs)
    }
    r.check('the blimp reaches the human before it lifts (intercept, not a corner)',
        interceptGap !== null && interceptGap < 20, `gap=${interceptGap === null ? 'never lifted' : Math.round(interceptGap)}`)
    r.check('a right-half giant is hauled back to where it fell, not to the left edge',
        gs.player.x > gs.cityLen / 2 && Math.abs(gs.player.x - deathX) < 300,
        `respawn=${Math.round(gs.player.x)} fell=${deathX} half=${gs.cityLen / 2}`)
    r.check('the local rescue still rewinds the day and shields the drop',
        gs.score === gs.dayStartScore && gs.player.invuln >= 100 && gs.player.hp === 100)
}
{
    // the city edges: the human is clamped, the blimp still finds them
    for (const [label, x] of [['right', null], ['left', 60]]) {
        const gs = makeGame({ seed: 3 }); disarm(gs)
        const deathX = label === 'right' ? gs.cityLen - 30 : x
        gs.player.x = deathX
        gs.player.invuln = 0
        damagePlayer(gs, 999)
        until(gs, () => !gs.player.reverting, 2500)
        r.check(`the ${label}-edge rescue is local too (clamped human, tracking blimp)`,
            !gs.player.reverting && Math.abs(gs.player.x - deathX) < 300 && gs.player.hp === 100,
            `respawn=${Math.round(gs.player.x)} fell=${deathX}`)
    }
}

// -------------------------------------------------------- the lives law ----
{
    const gs = makeGame({ seed: 4, lives: 1 })
    gs.player.invuln = 0
    damagePlayer(gs, 999)
    r.check('the last life ends the tour — no blimp for a finished giant',
        gs.end === 'over' && gs.lives === 0 && !gs.player.reverting)
    const gs3 = makeGame({ seed: 4 })
    for (let i = 0; i < 2; i++) {
        gs3.player.invuln = 0
        damagePlayer(gs3, 999)
        if (i === 0) until(gs3, () => !gs3.player.reverting, 2500)
    }
    r.check('three hits take three lives (rescues included)', gs3.lives === 1, `lives=${gs3.lives}`)
}

// ------------------------------------------------------- bullets + stun ----
{
    const gs = makeGame({ seed: 6 })
    disarm(gs)
    gs.player.x = 200; gs.player.y = GROUND; gs.player.onGround = true; gs.player.invuln = 0
    gs.bullets.push({ x: 200, y: GROUND - 50, vx: 0, vy: 0, life: 30, col: '#fff' })
    play(gs)
    r.check('a bullet takes a literal 9 HP and flickers 48 ticks of mercy',
        gs.player.hp === 91 && gs.player.invuln === 48, `hp=${gs.player.hp} inv=${gs.player.invuln}`)
    gs.bullets.push({ x: 200, y: GROUND - 50, vx: 0, vy: 0, life: 30, col: '#fff' })
    play(gs)
    r.check('mercy flicker is real: a second bullet during it does nothing', gs.player.hp === 91)
    const stun = makeGame({ seed: 8 })
    stun.player.stunT = 60
    const x0 = stun.player.x
    for (let i = 0; i < 40; i++) play(stun, { right: true, a: true, up: true, b: true })
    r.check('a stunned giant cannot walk, punch, climb or eat', stun.player.x === x0 && stun.player.attackT === 0)
    until(stun, () => stun.player.stunT === 0, 120)
    play(stun, { right: true })
    r.check('the stun wears off and the giant walks again', stun.player.x > x0)
}

// --------------------------------------------------- facades eat shells ----
{
    // #6326: a standing tower is cover. A tank across the street cannot reach
    // a player hugging the facade — the shell dies on the concrete with a clink.
    const gs = makeGame({ seed: 6 })
    disarm(gs)
    gs.civilians.length = 0
    const b = gs.buildings[2]
    sideOf(gs, b, -1)                                  // player on the street, left of the tower
    // far side, outside the 620px chase ring but inside the 780px gun ring:
    // the tank fires and holds — every shell must cross the tower to reach us.
    gs.tanks.push({ x: b.x + b.w + 500, y: GROUND, vx: 0, hp: 4, reload: 30, wob: 0 })
    const hp0 = gs.player.hp
    let clinks = 0
    for (let i = 0; i < 600; i++) {
        play(gs)
        for (const e of clearEv(gs)) if (e.t === 'clink') clinks++
    }
    r.check('a tower stops shells: the tank across the street cannot reach the player at the facade',
        gs.player.hp === hp0 && clinks > 0, `hp=${gs.player.hp}/${hp0} clinks=${clinks}`)

    // raze every tower on the firing lane and the same lane is lethal again —
    // cover is the STANDING tower, nothing else.
    const lo = Math.min(gs.player.x, gs.tanks[0].x), hi = Math.max(gs.player.x, gs.tanks[0].x)
    for (const bb of gs.buildings) if (bb.x + bb.w > lo && bb.x < hi) bb.alive = false
    gs.player.hp = hp0; gs.player.invuln = 0
    let hit = false
    for (let i = 0; i < 600 && !hit; i++) {
        play(gs)
        if (gs.player.hp < hp0) hit = true
        clearEv(gs)
    }
    r.check('a razed lane stops shielding: the same tank now lands its shells', hit, `hp=${gs.player.hp}`)

    // a tank that drove THROUGH a footprint fires from behind its own wall —
    // that shell already passed the concrete, so it keeps flying (no muzzle clink).
    const gs3 = makeGame({ seed: 6 })
    disarm(gs3)
    gs3.civilians.length = 0
    const b3 = gs3.buildings[2]
    gs3.tanks.push({ x: b3.x + b3.w / 2, y: GROUND, vx: 0, hp: 4, reload: 5, wob: 0 })
    gs3.player.x = b3.x - 400; gs3.player.y = GROUND; gs3.player.onGround = true
    clearEv(gs3)
    let shellLived = false, muzzleClink = false
    for (let i = 0; i < 30; i++) {
        play(gs3)
        if (gs3.bullets.length) shellLived = true
        for (const e of clearEv(gs3)) if (e.t === 'clink') muzzleClink = true
    }
    r.check('a shell fired from inside a tower keeps flying (no muzzle clink)', shellLived && !muzzleClink)
}

// ------------------------------------------------ combo, meals and loot ----
{
    const gs = makeGame({ seed: 2 }); disarm(gs)
    gs.player.hp = 60; gs.combo = 1; gs.comboT = 0
    const c = gs.civilians[0]
    // isolate the bystanders: the stomp crushes whatever stands under the boots,
    // so the meal-at-point-blank pin needs clear street around the target
    gs.civilians.forEach((cc, i) => { if (i !== 0) cc.x = c.x > gs.cityLen / 2 ? 60 : gs.cityLen - 60 })
    gs.player.x = c.x
    clearEv(gs)
    play(gs, { b: true })
    r.check('EAT hauls in a meal: +16 HP and a literal 250 at combo x1',
        gs.player.hp === 76 && gs.score === 250, `hp=${gs.player.hp} score=${gs.score}`)
    r.check('the combo rides the meal (x1 -> x1.5, and it decays)', gs.combo === 1.5 && gs.comboT === 300)
    gs.comboT = 1; play(gs)
    r.check('a quiet five seconds drops the combo back to x1', gs.combo === 1)
    gs.combo = 8; gs.player.hp = 99
    const s1 = gs.score
    for (const cc of gs.civilians) cc.x = gs.player.x + 40
    play(gs, { b: true })
    r.check('the combo caps at x8 (a meal pays 2000, never more)', gs.score - s1 === 2000, `delta=${gs.score - s1}`)
    // a punched waving civilian pays 100 + 150 and lifts the combo
    const gs2 = makeGame({ seed: 2 }); isolate(gs2)
    // the block past the last tower is guaranteed clear street (layout margin)
    const w = gs2.civilians[0]
    w.x = gs2.cityLen - 140; w.waving = true
    gs2.player.x = w.x - 20; gs2.player.facing = 1; gs2.combo = 1; gs2.comboT = 0
    gs2.civilians.forEach((cc, i) => { if (i !== 0) cc.x = i % 2 ? 60 : gs2.cityLen - 400 })
    clearEv(gs2)
    play(gs2, { a: true })
    const pts = clearEv(gs2).filter((e) => e.t === 'points').map((e) => e.pts)
    r.check('mercy is not in the score table: a waving civilian pays 100 + 150 and lifts the combo',
        pts.includes(100) && pts.includes(150) && gs2.combo === 1.5, `pts=${pts.join('+')} combo=${gs2.combo}`)
}

// ------------------------------------------------------------- the stomp ----
{
    // #6355: the giant's feet are a weapon. A boot landing on the street
    // flattens what stands under it; walking over traffic crushes it too;
    // tanks are armored against the walk-over and hold a stand-off instead of
    // driving through the monster. Expectations are literal numbers (the
    // TETRIS lesson): 300 / 100 / 400 / 2 / 130 are written out, not imported.
    const mkCiv = (x) => ({ x, y: GROUND, vx: 0, wob: 0, waving: false, corpse: false, eaten: false, color: '#d98a8a', hat: false })
    const street = (seed, setup) => {
        const gs = makeGame({ seed })
        disarm(gs)
        gs.civilians.length = 0
        // raze the skyline but keep ONE tower standing: the city-clear law
        // (remaining === 0) would otherwise fire mid-pin and pay a literal 1000
        gs.buildings.slice(1).forEach((b) => { b.alive = false })
        const p = gs.player
        p.x = gs.cityLen - 420; p.y = GROUND; p.vx = 0; p.vy = 0; p.onGround = true; p.facing = 1
        if (setup) setup(gs)
        clearEv(gs)
        return gs
    }
    const drop = (gs) => { gs.player.y = GROUND - 60; gs.player.vy = 300; gs.player.onGround = false }

    {   // a landing boot flattens the car under it
        const gs = street(6, (g) => { g.cars.push({ x: g.player.x, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 }) })
        const s0 = gs.score
        drop(gs)
        play(gs)
        const evs = clearEv(gs)
        r.check('a landing boot flattens the car under it — a literal 300, gone from the street',
            gs.cars.length === 0 && gs.score - s0 === 300, `cars=${gs.cars.length} +${gs.score - s0}`)
        r.check('the crush reports a boom and a stomp for the shell',
            evs.some((e) => e.t === 'boom') && evs.some((e) => e.t === 'stomp'))
    }
    {   // a landing boot puts a civilian down — and lifts no combo
        const gs = street(6, (g) => { g.civilians.push(mkCiv(g.player.x)) })
        const s0 = gs.score
        drop(gs)
        play(gs)
        r.check('a landing boot puts a civilian down for a literal 100 — and lifts no combo',
            gs.civilians[0].corpse === true && gs.score - s0 === 100 && gs.combo === 1, `+${gs.score - s0} combo=${gs.combo}`)
    }
    {   // walking over traffic crushes it too — cars and civilians, no combo
        const gs = street(6, (g) => {
            g.cars.push({ x: g.player.x + 120, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
            g.civilians.push(mkCiv(g.player.x + 200))
        })
        const s0 = gs.score
        for (let i = 0; i < 60; i++) play(gs, { right: true })
        r.check('walking over traffic flattens it: the car pays a literal 300, the civilian a literal 100',
            gs.cars.length === 0 && gs.civilians[0].corpse === true && gs.score - s0 === 400,
            `cars=${gs.cars.length} corpse=${gs.civilians[0].corpse} +${gs.score - s0}`)
        r.check('the stomp adds no combo — meals are the combo engine', gs.combo === 1, `combo=${gs.combo}`)
    }
    {   // tanks are armored against the walk-over: the giant steps over
        const gs = street(6, (g) => { g.tanks.push({ x: g.player.x + 100, y: GROUND, vx: 0, hp: 4, reload: 1e9, wob: 0 }) })
        for (let i = 0; i < 40; i++) play(gs, { right: true })
        r.check('walking over a tank spares it — the boot only falls, it does not grind',
            gs.player.x > gs.tanks[0].x + 60 && gs.tanks[0].hp === 4,
            `hp=${gs.tanks[0].hp} crossed=${Math.round(gs.player.x - gs.tanks[0].x)}px`)
    }
    {   // a real jump: the landing boot deals a literal 2 — two stomps kill
        const gs = street(6, (g) => { g.tanks.push({ x: g.player.x, y: GROUND, vx: 0, hp: 4, reload: 1e9, wob: 0 }) })
        const t = gs.tanks[0]
        play(gs, { up: true })
        r.check('the giant leaves the ground on UP', !gs.player.onGround && gs.player.vy < 0, `vy=${gs.player.vy.toFixed(1)}`)
        let n = 0
        while (!gs.player.onGround && n++ < 200) play(gs)
        r.check('a landing boot deals a literal 2 to the tank deck — armored, not flattened',
            t.hp === 2 && !t.dead && gs.tanks.length === 1, `hp=${t.hp}`)
        const s1 = gs.score
        play(gs, { up: true })
        while (!gs.player.onGround && n++ < 400) play(gs)
        r.check('a second landing boot kills the tank — a literal 400',
            t.dead && gs.tanks.length === 0 && gs.score - s1 === 400, `dead=${t.dead} +${gs.score - s1}`)
    }
    {   // a roof landing never reaches the street
        const gs = makeGame({ seed: 12 })
        disarm(gs)
        gs.civilians.length = 0
        const b = gs.buildings[2]
        gs.cars.push({ x: b.x + b.w / 2, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
        const p = gs.player
        p.x = b.x + b.w / 2
        p.y = GROUND - b.h - 10; p.vy = 30; p.onGround = false
        const s0 = gs.score
        play(gs)
        r.check('a roof landing never reaches the street — the car underneath is spared',
            p.onGround && Math.abs(p.y - (GROUND - b.h)) < 1 && gs.cars.length === 1 && gs.score === s0,
            `y=${Math.round(p.y)} top=${Math.round(GROUND - b.h)} cars=${gs.cars.length}`)
    }
    {   // jumping OVER traffic spares it — the boot only falls where it lands
        const gs = street(13, (g) => { g.cars.push({ x: g.player.x + 150, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 }) })
        const carX = gs.cars[0].x
        play(gs, { up: true, right: true })
        let n = 0
        while (!gs.player.onGround && n++ < 200) play(gs, { right: true })
        r.check('jumping OVER traffic spares it — the crush box is the boot, not the wake',
            gs.player.onGround && gs.cars.length === 1 && Math.abs(gs.player.x - carX) > 54,
            `landed=${Math.round(gs.player.x)} car=${Math.round(carX)}`)
    }
    {   // the stand-off: a chasing tank holds a literal 130px and keeps firing
        const gs = street(15, (g) => { g.tanks.push({ x: g.player.x + 400, y: GROUND, vx: 0, hp: 4, reload: 120, wob: 0 }) })
        const p = gs.player
        let shots = 0
        for (let i = 0; i < 600; i++) {
            play(gs)
            for (const e of clearEv(gs)) if (e.t === 'shoot') shots++
        }
        const dist = Math.abs(gs.tanks[0].x - p.x)
        r.check('a chasing tank holds a literal 130px stand-off — it never drives through the giant',
            dist >= 128 && dist <= 131 && gs.tanks[0].hp === 4, `dist=${dist.toFixed(1)} hp=${gs.tanks[0].hp}`)
        r.check('the stand-off tank still guns the giant — it holds, it does not surrender',
            shots > 0, `shots=${shots}`)
    }
}

// ------------------------------------------- grab & hurl, the signature ----
{
    // The 1986 idea's signature move, rebuilt without its names: HURL grabs
    // the nearest car in reach and hauls it overhead; PUNCH (or HURL again)
    // releases it on a flat arc. The arc crushes what it meets in flight and
    // the street takes the blast. Every proof disarms the military first and
    // razes the flight corridor, so nothing scores by accident.
    const gs = makeGame({ seed: 6 })
    disarm(gs)
    gs.civilians.length = 0
    for (const b of gs.buildings) if (b.x + b.w > 200 && b.x < 800) b.alive = false
    if (!gs.buildings.some((b) => b.alive)) gs.buildings[gs.buildings.length - 1].alive = true
    const p = gs.player
    p.x = 400; p.y = GROUND; p.onGround = true; p.invuln = 1e9; p.facing = 1
    // traffic just out of stomp range (54) but inside grab reach (96)
    gs.cars.push({ x: 490, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    gs.cars.push({ x: 470, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    play(gs)
    clearEv(gs)
    play(gs, { throw: true })
    const gev = clearEv(gs)
    r.check('HURL grabs the NEAREST car in reach — the far one stays in traffic',
        !!p.held && gs.cars.length === 1 && gs.cars[0].x === 490 && gev.some((e) => e.t === 'grab'),
        `held=${p.held ? 'yes' : 'no'} cars=${gs.cars.map((c) => c.x).join(',')}`)
    play(gs, {})                            // the follow lifts the haul overhead
    r.check('the haul rides OVERHEAD, not in the street',
        p.held && p.held.y < GROUND - 100, `heldY=${p.held ? p.held.y.toFixed(0) : '-'}`)
    // HURL again releases it — the forward, lofted arc
    play(gs, {})
    play(gs, { throw: true })
    const pr0 = gs.projectiles[0]
    r.check('HURL again hurls the haul — forward and lofted, the giant empty-handed',
        gs.projectiles.length === 1 && !p.held && pr0.vx === 9 && pr0.vy < 0,
        `proj=${gs.projectiles.length} vx=${pr0 ? pr0.vx : '-'} vy=${pr0 ? pr0.vy.toFixed(2) : '-'}`)
    // and PUNCH releases it too — a raised car IS the punch, no swing
    for (let i = 0; i < 60 && gs.projectiles.length; i++) { play(gs); clearEv(gs) }   // let the first arc finish
    clearEv(gs)
    gs.cars.push({ x: 470, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    play(gs, { throw: true })          // re-grip the traffic at the boots
    play(gs, {})
    play(gs, { a: true })
    r.check('PUNCH while hauling hurls the car instead of swinging a fist',
        gs.projectiles.length === 1 && p.attackT === 0 && !p.held,
        `proj=${gs.projectiles.length} attackT=${p.attackT}`)

    // reach is a grip, not the whole block: traffic one street over is safe
    const gs0 = makeGame({ seed: 6 })
    disarm(gs0); gs0.civilians.length = 0
    for (const b of gs0.buildings) if (b.x + b.w > 200 && b.x < 700) b.alive = false
    if (!gs0.buildings.some((b) => b.alive)) gs0.buildings[gs0.buildings.length - 1].alive = true
    gs0.player.x = 400; gs0.player.y = GROUND; gs0.player.onGround = true
    gs0.cars.push({ x: 600, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    play(gs0)
    play(gs0, { throw: true })
    r.check('HURL with no traffic in reach grabs nothing — the grip is 96px, not the block',
        !gs0.player.held && gs0.cars.length === 1)

    // #12411: the in-range tell — the shell marks exactly the car HURL would
    // take, and hides whenever the press would not grip. The predicate is the
    // reach rule's one source of truth (grabCar takes it; the shell draws it),
    // so the law is pinned on the predicate itself: the nearest car in reach,
    // marked iff on the ground and not climbing, stunned, hauling, mid-revert
    // or ended — with the 96px grip strict (a car at exactly 96px is traffic).
    const gsm = makeGame({ seed: 6 })
    disarm(gsm)
    gsm.civilians.length = 0
    for (const b of gsm.buildings) if (b.x + b.w > 200 && b.x < 800) b.alive = false
    if (!gsm.buildings.some((b) => b.alive)) gsm.buildings[gsm.buildings.length - 1].alive = true
    const pm = gsm.player
    pm.x = 400; pm.y = GROUND; pm.onGround = true; pm.invuln = 1e9; pm.facing = 1
    gsm.cars.push({ x: 490, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    gsm.cars.push({ x: 470, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    const marked = grabbableCar(gsm)
    r.check('the tell marks the NEAREST car in reach — 470 before 490',
        marked === gsm.cars[1] && marked.x === 470, `marked=${marked ? marked.x : 'null'}`)
    // the grip is strict: exactly 96px is traffic, one pixel inside is a target
    gsm.cars.length = 0
    gsm.cars.push({ x: 496, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    r.check('a car at exactly 96px wears no ring — the grip is strict',
        grabbableCar(gsm) === null, `marked=${grabbableCar(gsm) ? 'yes' : 'no'}`)
    gsm.cars[0].x = 495
    r.check('one pixel inside the grip the ring appears',
        grabbableCar(gsm) === gsm.cars[0], `marked=${grabbableCar(gsm) ? grabbableCar(gsm).x : 'null'}`)
    // the tell hides in every state the press would not grip — each guard is
    // load-bearing; the mutant that drops one dies on its own line
    const hide = (name, apply) => {
        const keep = { stunT: pm.stunT, climb: pm.climb, onGround: pm.onGround, held: pm.held, reverting: pm.reverting, end: gsm.end }
        apply()
        r.check(`the tell hides ${name} — the press would not grip`,
            grabbableCar(gsm) === null, `marked=${grabbableCar(gsm) ? 'yes' : 'no'}`)
        pm.stunT = keep.stunT; pm.climb = keep.climb; pm.onGround = keep.onGround
        pm.held = keep.held; pm.reverting = keep.reverting; gsm.end = keep.end
    }
    hide('mid-stun', () => { pm.stunT = 30 })
    hide('mid-climb', () => { pm.climb = gsm.buildings.find((b) => b.alive) })
    hide('airborne', () => { pm.onGround = false })
    hide('hauling', () => { pm.held = gsm.cars[0] })
    hide('mid-revert', () => { pm.reverting = true })
    hide('after the tour ends', () => { gsm.end = 'won' })
    // end to end: the marked car IS the car the press takes — the tell never
    // points at a grip the rule would refuse
    play(gsm)
    const marked2 = grabbableCar(gsm)
    play(gsm, { throw: true })
    r.check('the marked car IS the one HURL takes — the tell previews the grip',
        !!marked2 && pm.held === marked2, `held=${pm.held ? pm.held.x : '-'} marked=${marked2 ? marked2.x : 'null'}`)

    // the arc is anti-armor: a thrown car deals a stomp's 2 to a tank deck in
    // flight, and a second haul finishes it for the tank's 400
    const gs2 = makeGame({ seed: 6 })
    disarm(gs2)
    gs2.civilians.length = 0
    const p2 = gs2.player
    p2.x = 300; p2.y = GROUND; p2.onGround = true; p2.invuln = 1e9; p2.facing = 1
    for (const b of gs2.buildings) if (b.x + b.w > 250 && b.x < 700) b.alive = false
    if (!gs2.buildings.some((b) => b.alive)) gs2.buildings[gs2.buildings.length - 1].alive = true
    gs2.tanks.push({ x: 610, y: GROUND, vx: 0, hp: 4, reload: 1e9, wob: 0 })
    gs2.cars.push({ x: 370, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    play(gs2)
    play(gs2, { throw: true })
    play(gs2, {})
    play(gs2, { a: true })             // hurl #1
    let tankHit = false
    for (let i = 0; i < 60 && !tankHit; i++) {
        play(gs2)
        if (gs2.tanks.length && gs2.tanks[0].hp < 4) tankHit = true
        clearEv(gs2)
    }
    r.check('a thrown car crushes a tank deck for a stomp\'s 2 in flight',
        tankHit && gs2.tanks[0].hp === 2, `hp=${gs2.tanks[0] ? gs2.tanks[0].hp : 'gone'}`)
    gs2.cars.push({ x: 370, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    play(gs2, { throw: true })         // haul #2
    play(gs2, {})
    play(gs2, { a: true })
    let tankGone = false
    for (let i = 0; i < 60 && !tankGone; i++) {
        play(gs2)
        if (!gs2.tanks.length) tankGone = true
        clearEv(gs2)
    }
    r.check('a second thrown car flattens the deck — the tank pays its 400 and is gone',
        tankGone && gs2.score === 400, `tanks=${gs2.tanks.length} score=${gs2.score}`)

    // the haul flies in the giant's plane, not the street's: a standing tower
    // between the giant and the tank does NOT eat the throw. The facades stop
    // the military's shells (#6326); the giant's haul was in its hands, in
    // front of the towers, and the throw keeps that plane. Seed 6 stands its
    // first tower at ~262..402 — right in the lane from the boots to the deck.
    const gs8 = makeGame({ seed: 6 })
    disarm(gs8)
    gs8.civilians.length = 0
    const p8 = gs8.player
    p8.x = 200; p8.y = GROUND; p8.onGround = true; p8.invuln = 1e9; p8.facing = 1
    const wall = gs8.buildings.find((b) => b.alive && b.x > 200 && b.x + b.w < 600)
    gs8.tanks.push({ x: 610, y: GROUND, vx: 0, hp: 4, reload: 1e9, wob: 0 })
    gs8.cars.push({ x: 270, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    play(gs8)
    play(gs8, { throw: true })         // grab the traffic at the boots
    play(gs8, {})
    play(gs8, { a: true })             // hurl #1 — through the tower's own wall
    let wallPass = false
    for (let i = 0; i < 60 && !wallPass; i++) {
        play(gs8)
        if (gs8.tanks.length && gs8.tanks[0].hp < 4) wallPass = true
        clearEv(gs8)
    }
    r.check('a standing tower does not eat the haul — the throw flies through and cracks the deck',
        wallPass && gs8.tanks[0].hp === 2 && wall && wall.alive && wall.hp === wall.maxhp,
        `tower=${wall ? `${wall.x}..${wall.x + wall.w} hp${wall.hp}/${wall.maxhp}` : 'none'} tank=${gs8.tanks[0] ? gs8.tanks[0].hp : 'gone'}`)
    gs8.cars.push({ x: 270, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    play(gs8, { throw: true })         // haul #2
    play(gs8, {})
    play(gs8, { a: true })
    let wallGone = false
    for (let i = 0; i < 60 && !wallGone; i++) {
        play(gs8)
        if (!gs8.tanks.length) wallGone = true
        clearEv(gs8)
    }
    r.check('and the second haul finishes it — the tower never chip, the tank pays its 400',
        wallGone && gs8.score === 400 && wall && wall.hp === wall.maxhp,
        `score=${gs8.score} towerHp=${wall ? wall.hp : '-'}`)

    // the street takes the rest: a car that lands in traffic blasts every car
    // in its shadow for the car's 300
    const gs3 = makeGame({ seed: 6 })
    disarm(gs3)
    gs3.civilians.length = 0
    const p3 = gs3.player
    p3.x = 300; p3.y = GROUND; p3.onGround = true; p3.invuln = 1e9; p3.facing = 1
    for (const b of gs3.buildings) if (b.x + b.w > 250 && b.x < 800) b.alive = false
    if (!gs3.buildings.some((b) => b.alive)) gs3.buildings[gs3.buildings.length - 1].alive = true
    gs3.combo = 1
    gs3.cars.push({ x: 620, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    gs3.cars.push({ x: 670, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    gs3.cars.push({ x: 720, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    gs3.cars.push({ x: 370, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    const score0 = gs3.score
    play(gs3)
    play(gs3, { throw: true })
    play(gs3, {})
    play(gs3, { a: true })
    let landed = false
    for (let i = 0; i < 80 && !landed; i++) {
        play(gs3)
        if (!gs3.projectiles.length) landed = true
        clearEv(gs3)
    }
    r.check('the thrown car lands in traffic: the blast flattens all three for 300 each',
        landed && gs3.score === score0 + 900, `score=+${gs3.score - score0}`)

    // the arc also mows the crowd down — in flight, not at the landing
    const gs4 = makeGame({ seed: 6 })
    disarm(gs4)
    gs4.civilians.length = 0
    const p4 = gs4.player
    p4.x = 300; p4.y = GROUND; p4.onGround = true; p4.invuln = 1e9; p4.facing = 1
    for (const b of gs4.buildings) if (b.x + b.w > 250 && b.x < 700) b.alive = false
    if (!gs4.buildings.some((b) => b.alive)) gs4.buildings[gs4.buildings.length - 1].alive = true
    gs4.civilians.push({ x: 600, y: GROUND, vx: 0, wob: 0 })
    gs4.cars.push({ x: 370, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    play(gs4)
    play(gs4, { throw: true })
    play(gs4, {})
    play(gs4, { a: true })
    let mowed = false
    for (let i = 0; i < 60 && !mowed; i++) {
        play(gs4)
        mowed = gs4.civilians.some((c) => c.corpse)
        clearEv(gs4)
    }
    r.check('a civilian caught in the arc is crushed in flight', mowed)

    // the haul obeys the giant's condition: stunned, airborne or shrinking,
    // there is no grip
    const gs5 = makeGame({ seed: 6 })
    disarm(gs5); gs5.civilians.length = 0
    for (const b of gs5.buildings) if (b.x + b.w > 200 && b.x < 600) b.alive = false
    if (!gs5.buildings.some((b) => b.alive)) gs5.buildings[gs5.buildings.length - 1].alive = true
    gs5.cars.push({ x: 470, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    gs5.player.x = 400; gs5.player.y = GROUND; gs5.player.onGround = true
    gs5.player.stunT = 60
    play(gs5)
    play(gs5, { throw: true })
    play(gs5, {})
    r.check('a stunned giant cannot haul — HURL finds no grip',
        !gs5.player.held && gs5.cars.length === 1)
    until(gs5, () => gs5.player.stunT === 0, 120)
    play(gs5, { throw: true })
    r.check('the stun wears off and the grip returns', !!gs5.player.held)

    const gs6 = makeGame({ seed: 6 })
    disarm(gs6); gs6.civilians.length = 0
    gs6.cars.push({ x: 470, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    gs6.player.x = 400; gs6.player.y = GROUND - 120; gs6.player.vy = 0; gs6.player.onGround = false
    play(gs6)
    play(gs6, { throw: true })
    r.check('a giant in mid-air cannot haul a car up to it', !gs6.player.held)

    const gs7 = makeGame({ seed: 6 })
    disarm(gs7); gs7.civilians.length = 0
    for (const b of gs7.buildings) if (b.x + b.w > 200 && b.x < 600) b.alive = false
    if (!gs7.buildings.some((b) => b.alive)) gs7.buildings[gs7.buildings.length - 1].alive = true
    gs7.cars.push({ x: 470, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    gs7.player.x = 400; gs7.player.y = GROUND; gs7.player.onGround = true; gs7.player.invuln = 0
    play(gs7)
    play(gs7, { throw: true })
    play(gs7, {})
    r.check('the giant is hauling before it falls', !!gs7.player.held)
    damagePlayer(gs7, 999)
    r.check('the shrinking giant drops whatever it was hauling',
        !gs7.player.held && gs7.player.reverting)
}

// ---------------------------------- the flight is not a still life, #12407 ----
// The 1986 read: stolen metal IN MOTION — the car tumbled end over end and
// shed debris on its arc. The release now sets the tumble (with the throw),
// the sim integrates it every tick and marks the arc every third tick, and the
// consumer draws the rotation and sheds chunks through the EXISTING debris
// channel. No rule of the arc changed: same vx/vy/gravity, same crush radii,
// same landing blast — only the flight stopped being a still life.
{
    const gs9 = makeGame({ seed: 6 })
    disarm(gs9)
    gs9.civilians.length = 0
    for (const b of gs9.buildings) if (b.x + b.w > 200 && b.x < 900) b.alive = false
    if (!gs9.buildings.some((b) => b.alive)) gs9.buildings[gs9.buildings.length - 1].alive = true
    const p9 = gs9.player
    p9.x = 400; p9.y = GROUND; p9.onGround = true; p9.invuln = 1e9; p9.facing = 1
    gs9.cars.push({ x: 470, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    play(gs9)
    play(gs9, { throw: true })       // grab the traffic at the boots
    play(gs9, {})                    // the follow lifts it overhead
    r.check('the haul rides overhead level — the tumble starts at the release, not the grip',
        !!p9.held && p9.held.rot === undefined, `held=${p9.held ? 'yes' : 'no'}`)
    play(gs9, { throw: true })       // release — the arc begins
    clearEv(gs9)
    const pr9 = gs9.projectiles[0]
    r.check('the release sets the tumble — spin with the throw, one car one arc',
        gs9.projectiles.length === 1 && pr9.vr !== 0 && Math.sign(pr9.vr) === Math.sign(pr9.vx),
        `proj=${gs9.projectiles.length} vx=${pr9 ? pr9.vx : '-'} vr=${pr9 ? pr9.vr : '-'}`)
    const rotAtRelease = pr9 ? pr9.rot : NaN
    let trailEv = 0
    for (let i = 0; i < 8; i++) {
        play(gs9)
        for (const e of clearEv(gs9)) if (e.t === 'trail') trailEv++
    }
    r.check('the tumble integrates through the flight — rot advances by vr every tick',
        gs9.projectiles.length === 1 && Math.abs(pr9.rot - (rotAtRelease + pr9.vr * 8)) < 1e-9,
        `rot=${pr9 ? pr9.rot.toFixed(3) : '-'} want=${(rotAtRelease + pr9.vr * 8).toFixed(3)}`)
    r.check('the arc marks itself every third tick — the trail follows the flight',
        trailEv === 3, `trail=${trailEv}`)
    // and the spin follows the throw, not the clock: a left-facing haul flips
    // the other way
    gs9.cars.push({ x: 330, y: GROUND, vx: 0, hp: 2, reload: 1e9, wob: 0 })
    p9.facing = -1
    play(gs9, { throw: true })       // grab the traffic behind
    play(gs9, {})
    play(gs9, { throw: true })       // release left
    const pr9L = gs9.projectiles.find((pr) => pr.vx < 0)
    r.check('a left-facing throw tumbles the other way — spin follows the throw',
        !!pr9L && pr9L.vr < 0 && Math.sign(pr9L.vr) === Math.sign(pr9L.vx),
        `vx=${pr9L ? pr9L.vx : '-'} vr=${pr9L ? pr9L.vr : '-'}`)

    // the consumer: the flight draws its tumble, and the trail sheds through
    // the debris channel that already exists — no second particle path grows
    const jx9 = readFileSync(JX, 'utf8')
    const prDraw = (jx9.match(/for \(const pr of g\.projectiles\) drawCar\([^\n]*/) || [])[0]
    r.check('the flight draws the tumble — the projectile passes its rot to the car sprite',
        prDraw !== undefined && /rot:\s*pr\.rot/.test(prDraw), prDraw || 'no projectile drawCar call')
    const trailCase = (jx9.match(/case 'trail':([^\n]*)/) || [])[1]
    r.check('the trail sheds chunks through the debris channel (one channel, not two)',
        trailCase !== undefined && /debris\.push\(/.test(trailCase) && !/parts\.push\(/.test(trailCase),
        trailCase !== undefined ? trailCase.trim().slice(0, 60) : "no case 'trail' in index.jsx")
}

// ---------------------------------------------------------- the sky fight ----
{
    // #6362: the hunter sinks. The loft band (y 70–160) sat 464–554 px above
    // the street where no street-level attack could reach — the sky was
    // scenery, not a fight. Now a reloaded chopper with the giant in range
    // makes an attack run: it dives to the strafe band (a literal 320), holds
    // and fires there, then climbs home to its loft. The jump up-punch owns
    // the band. Expectations are literal numbers (the TETRIS lesson):
    // 320 / 90 / 2.5 / 3 / 500 / 82 are written out, not imported.
    const sky = (seed, setup) => {
        const gs = makeGame({ seed })
        disarm(gs)
        gs.civilians.length = 0
        // raze the skyline but keep ONE tower standing: the city-clear law
        // (remaining === 0) would otherwise fire mid-pin and pay a literal 1000
        gs.buildings.slice(1).forEach((b) => { b.alive = false })
        const p = gs.player
        p.x = gs.cityLen - 420; p.y = GROUND; p.vx = 0; p.vy = 0; p.onGround = true; p.facing = 1
        // one hunter parked exactly over the fist's reach: the punch point is
        // p.x + 74 facing right, so ox = 0 and the pin measures the geometry
        gs.helicopters.push({ x: p.x + 74, y: 110, loftY: 110, vx: 0, hp: 3, reload: 30, wob: 0, mode: 'loft', strafeT: 0 })
        if (setup) setup(gs)
        clearEv(gs)
        return gs
    }

    {   // the attack run begins: reloaded + in range → the dive, never a loft shot
        const gs = sky(7)
        const h = gs.helicopters[0]
        const nDive = until(gs, () => h.mode !== 'loft', 200)
        r.check('a reloaded chopper with the giant in range dives off its loft — the loft sniper is dead',
            nDive > 0 && nDive < 100 && h.mode === 'dive', `mode=${h.mode} n=${nDive}`)
        const nStrafe = until(gs, () => h.mode === 'strafe', 400)
        r.check('the dive sinks to a literal 320 strafe band and holds — a telegraphed sink, not a teleport',
            nStrafe > 60 && h.y === 320 && h.mode === 'strafe', `y=${h.y} n=${nStrafe}`)
    }
    {   // the telegraph law: no shell from altitude — the shot comes from the run
        const gs = sky(7)
        const h = gs.helicopters[0]
        let shots = 0
        for (let i = 0; i < 110; i++) {
            play(gs)
            shots += clearEv(gs).filter((e) => e.t === 'shoot').length
        }
        r.check('a diving chopper never fires from altitude — zero shells before the strafe run',
            shots === 0 && (h.mode === 'dive' || h.mode === 'strafe'), `shots=${shots} mode=${h.mode}`)
        until(gs, () => h.mode === 'strafe', 200)
        play(gs)   // the strafe tick: reloaded since the dive → it fires
        const b = gs.bullets[0]
        r.check('the strafe run fires — and the shell starts at the band, not the loft',
            !!b && b.y > 300 && b.y < 420 && b.vy > 0, `y=${b ? Math.round(b.y) : 'none'} vy=${b ? b.vy.toFixed(1) : '-'}`)
    }
    {   // the money pin: the jump up-punch owns the sky — three punches, one run
        const gs = sky(7)
        const h = gs.helicopters[0]
        until(gs, () => h.mode === 'strafe', 400)
        h.reload = 1e9   // isolate the anti-air rule from the fire rule
        clearEv(gs)
        const s0 = gs.score
        play(gs, { up: true })   // jump — just('up') fires on the press edge only
        for (let i = 1; i <= 46; i++) {
            // punch edges every 2 ticks through the hit window: the apex lands
            // ~tick 25 (feet y≈400) and the fist connects while feet ∈ (366, 530)
            play(gs, { up: true, a: i >= 10 && i % 2 === 0 })
        }
        r.check('the jump up-punch owns the strafe band — three punches in one run down a hunter (hp 3→0)',
            h.dead === true && gs.helicopters.length === 0, `dead=${h.dead} hp=${h.hp}`)
        r.check('the downed hunter pays a literal 500', gs.score - s0 === 500, `+${gs.score - s0}`)
    }
    {   // the run ends with a climb — and the hunt cycles
        const gs = sky(7)
        const h = gs.helicopters[0]
        until(gs, () => h.mode === 'strafe', 400)
        h.reload = 1e9
        const n = until(gs, () => h.mode === 'loft', 400)
        r.check('the strafe hold expires (~1.5 s) and the hunter climbs home to its literal 110 loft',
            n > 80 && h.y === 110 && h.mode === 'loft', `n=${n} y=${h.y}`)
        h.reload = 5
        const m = until(gs, () => h.mode === 'dive', 50)
        r.check('the hunt cycles: reloaded at the loft, the same chopper dives again',
            m > 0 && m < 20, `mode=${h.mode} m=${m}`)
    }
    r.check('the strafe band lives inside the jump up-punch reach — the fix is geometry, not hope',
        (() => {
            const apex = (1080 / 60) ** 2 / (2 * (2600 / 3600))    // JUMP_V² / 2·GRAV ≈ 224.3 px
            const fist = (624 - apex) - 110                        // feet at apex, up-aim offset −110
            const off = Math.abs((320 + 18) - fist)                // heli hit-circle centre vs fist point
            return off < 82 && Math.sqrt(82 * 82 - off * off) > 25 // inside the punch budget, room to align
        })(), 'literal geometry: 320+18 vs 624−224.3−110, budget 82')
}

// ------------------------------------------------- the window loot table ----
{
    const evs = []
    let food = 0, cash = 0, bomb = 0, stun = 0
    const playAll = (gs, inp) => { play(gs, inp); evs.push(...clearEv(gs)) }
    const sweep = (gs) => {
        let guard = 0
        while (buildingsLeft(gs) && guard++ < 60000) {
            const b = gs.buildings.find((x) => x.alive && !x.crumbling)
            if (!b) { playAll(gs, {}); continue }
            const open = b.wins.some((w) => !w.shattered)
            if (!open) { b.hp = 1; sideOf(gs, b, -1); playAll(gs, { a: gs.tick % 2 === 0 }); continue }
            b.sw = (b.sw || 0) + 1
            const side = b.sw % 2 === 0 ? 1 : -1
            sideOf(gs, b, side)
            b.hp = 1e9   // the tower holds still while every window gets rattled
            playAll(gs, { up: true })
            const top = GROUND - b.h
            let t = 0
            if (gs.player.climb === b) {
                while (gs.player.climb === b && gs.player.y > top + 70 && t++ < 400) playAll(gs, { up: true })
                // ride the facade back down, firing: the down-aim fist passes every row
                while (gs.player.climb === b && t++ < 1400) playAll(gs, { down: true, a: t % 3 === 0 })
            }
        }
    }
    for (const seed of [21, 22, 23, 24, 25, 26]) {
        const gs = makeGame({ seed })
        sweep(gs)
        // finish whatever is left standing with ground punches
        disarm(gs)
        let n = 0
        while (buildingsLeft(gs) && n++ < 20000) {
            const b = gs.buildings.find((x) => x.alive && !x.crumbling)
            if (b) sideOf(gs, b, n % 4 < 2 ? -1 : 1)
            playAll(gs, b ? { a: gs.tick % 2 === 0, down: gs.tick % 6 === 0 } : {})
        }
        for (const e of evs) {
            if (e.t !== 'popup') continue
            if (e.msg === '+FOOD') food++
            else if (e.msg === '+$') cash++
            else if (e.msg === 'BOMB!') bomb++
            else if (e.msg === 'STUNNED!') stun++
        }
    }
    const total = food + cash + bomb + stun
    r.check('the loot sweep smashes enough windows to judge the table (>= 800)', total >= 800, `n=${total}`)
    const f = food / total, c2 = cash / total, b2 = bomb / total, s2 = stun / total
    r.check('four in ten windows hide FOOD', Math.abs(f - 0.45) < 0.06, `${(f * 100).toFixed(1)}%`)
    r.check('three in ten hide CASH', Math.abs(c2 - 0.35) < 0.06, `${(c2 * 100).toFixed(1)}%`)
    r.check('one in eight hides a BOMB', Math.abs(b2 - 0.12) < 0.05, `${(b2 * 100).toFixed(1)}%`)
    r.check('one in twelve jumps out and STUNS', Math.abs(s2 - 0.08) < 0.045, `${(s2 * 100).toFixed(1)}%`)
    r.check('every loot kind actually happens', food > 0 && cash > 0 && bomb > 0 && stun > 0)
}

// ------------------------------------------------------- climb the wall ----
{
    const gs = makeGame({ seed: 12 })
    disarm(gs)
    const b = gs.buildings[2]
    sideOf(gs, b, -1)
    clearEv(gs)
    play(gs, { up: true })
    r.check('UP at a tower face grabs the wall (a jump beside a tower becomes a climb)',
        gs.player.climb === b && !gs.player.onGround)
    const y0 = gs.player.y
    for (let i = 0; i < 60; i++) play(gs, { up: true })
    r.check('holding UP scales the facade at ~3.25 px/tick', gs.player.climb === b && y0 - gs.player.y > 180, `climbed=${y0 - gs.player.y}`)
    until(gs, () => gs.player.y <= GROUND - b.h, b.h + 60, () => play(gs, { up: true }))
    r.check('the roof catches the climber (grounded two floors up)',
        gs.player.onGround && !gs.player.climb && Math.abs(gs.player.y - (GROUND - b.h)) < 1, `y=${Math.round(gs.player.y)} top=${GROUND - b.h}`)
    const hp0 = b.hp
    for (let i = 0; i < 40; i++) { play(gs, { a: gs.tick % 2 === 0 }) }
    r.check('a rooftop punch cracks the tower it stands on (auto down-aim)', b.hp < hp0 || b.crumbling > 0)
    // climb back down the far side and drop off
    const other = gs.buildings.find((x) => x.alive && !x.crumbling && x !== b) || b
    sideOf(gs, other, 1)
    gs.player.stunT = 0
    play(gs, { up: true })
    const yc = gs.player.y
    for (let i = 0; i < 400 && gs.player.climb === other; i++) play(gs, { down: true })
    r.check('holding DOWN descends the wall back to the street', gs.player.y >= GROUND - 1 && !gs.player.climb, `y=${Math.round(gs.player.y)}`)
    // push-off
    sideOf(gs, other, -1)
    gs.player.stunT = 0   // a window earlier may have sprung a bomb on us; this rule needs free hands
    play(gs, { up: true })
    clearEv(gs)
    play(gs, { left: true })
    r.check('← / → on a wall pushes off with a jump event and outward speed',
        !gs.player.climb && gs.player.vx < 0 && gs.events.some((e) => e.t === 'jump'))
    // towers block the street
    const gs2 = makeGame({ seed: 15 })
    disarm(gs2)
    const t2 = gs2.buildings[1]
    gs2.player.x = t2.x + t2.w / 2; gs2.player.y = GROUND; gs2.player.onGround = true; gs2.player.vx = 0
    play(gs2)
    r.check('a standing tower blocks the boulevard (the flanker gets pushed out)',
        gs2.player.x < t2.x || gs2.player.x > t2.x + t2.w, `x=${Math.round(gs2.player.x)} tower=${Math.round(t2.x)}..${Math.round(t2.x + t2.w)}`)
}

// ------------------------------------------------- panic runs away (#6336) ----
{
    // Civilians within earshot (420 px) flee the giant: their own distance never
    // drops, and the panic run is a literal 55 px/s. The old law had the crowd
    // sprinting INTO the monster's mouth — the chase was the whole point.
    const gs = makeGame({ seed: 5 })
    disarm(gs)
    const p = gs.player
    p.x = gs.cityLen / 2; p.y = GROUND; p.vx = 0; p.vy = 0; p.onGround = true
    for (let i = 0; i < 3; i++) play(gs)   // settle: any building push-out resolves first
    const px = p.x
    const mkCiv = (x, wob) => ({ x, y: GROUND, vx: 0, wob, waving: false, corpse: false, eaten: false, color: '#d98a8a', hat: false })
    gs.civilians.length = 0
    const right = mkCiv(px + 200, 0), left = mkCiv(px - 200, 3.1)
    gs.civilians.push(right, left)
    let worst = 0
    for (let i = 0; i < 120; i++) {
        play(gs)
        worst = Math.min(worst, Math.abs(right.x - px) - 200, Math.abs(left.x - px) - 200)
    }
    r.check('panic runs away: an in-earshot civilian\'s distance never drops', worst >= 0, `worst=${worst.toFixed(2)}px`)
    r.check('the fleeing crowd runs a literal 55 px/s (200 -> 310 px in 2 s)',
        Math.abs(right.x - px - 310) < 0.5 && Math.abs(px - left.x - 310) < 0.5,
        `R=${(right.x - px).toFixed(1)} L=${(px - left.x).toFixed(1)}`)
    // cornered at the boulevard clamp, the civilian holds the wall — never crawls in
    const gs2 = makeGame({ seed: 5 })
    disarm(gs2)
    const p2 = gs2.player
    p2.x = 300; p2.y = GROUND; p2.vx = 0; p2.vy = 0; p2.onGround = true
    for (let i = 0; i < 3; i++) play(gs2)
    const px2 = p2.x
    gs2.civilians.length = 0
    const cornered = mkCiv(50, 0)
    gs2.civilians.push(cornered)
    const dStart = Math.abs(50 - px2)
    let dMin = 1e9
    for (let i = 0; i < 120; i++) { play(gs2); dMin = Math.min(dMin, Math.abs(cornered.x - px2)) }
    r.check('a cornered civilian holds the clamp inside the earshot band',
        dStart < 420 && cornered.x === 50 && dMin >= dStart - 0.001,
        `d0=${Math.round(dStart)} dMin=${Math.round(dMin)} x=${cornered.x}`)
    // the pilot hunts: a hungry giant chases fleeing prey instead of standing still
    const gs3 = makeGame({ seed: 3 })
    disarm(gs3)
    gs3.player.hp = 50; gs3.player.x = 2500
    gs3.civilians.forEach((c, i) => { c.x = i === 0 ? 2800 : 60 })
    const hunt = plan(gs3)
    r.check('a hungry pilot (hp<60) hunts prey 300 px away instead of punching towers',
        hunt.right === true && hunt.left === undefined, JSON.stringify(hunt))
    gs3.tick = 6
    gs3.civilians[0].x = 2560
    const chomp = plan(gs3)
    r.check('at reach the hunter presses EAT on the cadence', chomp.b === true, JSON.stringify(chomp))
}

// ------------------------------------------- determinism (#494) + the tour ----
{
    const run = (seed, maxTicks, opts = {}, stop) => {
        const gs = makeGame({ seed, ...opts })
        const hashes = []
        let t = 0
        while (!gs.end && t < maxTicks && !(stop && stop(gs))) {
            step(gs, plan(gs)); t++
            if (t % 997 === 0) hashes.push(stateHash(gs))
        }
        return { gs, t, hashes }
    }
    const A = run(11, 60000)
    const B = run(11, 60000)
    r.check('seed + autopilot replay hash-for-hash (#494)',
        A.hashes.length > 0 && JSON.stringify(A.hashes) === JSON.stringify(B.hashes), `${A.hashes.length} checkpoints`)
    const C = run(12, 60000)
    r.check('a different seed storms a different city', A.hashes.length > 0 && A.hashes[0] !== C.hashes[0], `A@997=${A.hashes[0]} C@997=${C.hashes[0]}`)
    const D = run(11, 18000, {}, (g) => g.day >= 2)
    r.check('the autopilot razes day 1 (Peoria) inside five minutes of world time',
        D.gs.day >= 2 && !D.gs.end && D.gs.lives >= 1, `ticks=${D.t} (~${(D.t / 60).toFixed(0)}s) lives=${D.gs.lives}`)
    let win = null, slacks = []
    for (const s of [11, 13, 29, 71, 424242]) {
        const w = run(s, 120000, { lives: 2 })   // the slack rule: one fewer than dealt
        slacks.push(`${s}:${w.gs.end || 'unfinished'}@${w.t}`)
        if (!win && w.gs.end === 'won') win = { s, w }
        if (win) break
    }
    r.check('the autopilot WINS the twelve-city tour with one fewer life than dealt (slack)',
        !!win, slacks.join(' '))
    if (win) {
        r.check('a won tour ends clean: end=won, twelve dawns, every city banked',
            win.w.gs.end === 'won' && win.w.gs.day === DAYS + 1 && win.w.gs.score >= 12000,
            `seed=${win.s} score=${win.w.gs.score} lives=${win.w.gs.lives} ticks=${win.w.t}`)
        const R1 = run(win.s, 120000, { lives: 2 })
        r.check('the winning tour is deterministic end-to-end (replay hash-for-hash)',
            R1.gs.end === 'won' && R1.gs.score === win.w.gs.score && JSON.stringify(R1.hashes) === JSON.stringify(win.w.hashes),
            `replay=${R1.gs.score}`)
    } else {
        r.check('the winning tour is deterministic end-to-end (replay hash-for-hash)', false, 'no winning seed to replay')
    }
}

// ----------------------------------------------------------- mutants ----
if (process.argv.includes('--mutate')) {
    const MUTANTS = [
        ['a fresh giant starts with 4 lives', SIMF, 'export const START_LIVES = 3', 'export const START_LIVES = 4'],
        ['the cash band slides off the loot table', SIMF, '} else if (roll < 0.8) {', '} else if (roll < 0.6) {'],
        ['the blimp forgets to rewind the day\'s score', SIMF, 'gs.score = gs.dayStartScore', 'gs.score = gs.score || 0'],
        ['the tower crash pays 250 instead of 300', SIMF, 'addScore(gs, 300, b.x + b.w / 2, GROUND - b.h - 20)', 'addScore(gs, 250, b.x + b.w / 2, GROUND - b.h - 20)'],
        ['the morning papers stop printing giants', SIMF, 'gs.lives = Math.min(gs.lives + 1, LIFE_CAP)', 'gs.lives = gs.lives'],
        ['shells fly through concrete', SIMF, 'if (cover >= 0 && cover !== b.inB) {', 'if (false) {'],
        ['the crowd runs into the monster\'s mouth', SIMF, 'const dir = Math.sign(c.x - p.x) || 1', 'const dir = Math.sign(p.x - c.x) || 1'],
        ['the blimp drops you at half health', SIMF, 'p.hp = HP_MAX\n            p.invuln = RESPAWN_T', 'p.hp = 50\n            p.invuln = RESPAWN_T'],
        ['the blimp rescue stays at a fixed corner', SIMF, 'const d = Math.sign(p.humanX - p.blimp.x) || 1\n        p.blimp.x += d * 265 / 60\n        if (Math.abs(p.blimp.x - p.humanX) < 14) { p.revertPhase = \'descend\'; p.revertT = 0 }', 'const d = Math.sign(160 - p.blimp.x) || 1\n        p.blimp.x += d * 265 / 60\n        if (Math.abs(p.blimp.x - 160) < 14) { p.revertPhase = \'descend\'; p.revertT = 0 }'],
        ['attract copy wraps the pane', MF, '    \'FALL AND THE NEWS BLIMP HAULS YOU BACK\',\n', '    \'FALL FLAT ON THE BOULEVARD AND THE NEWS CREW FILMS IT ALL AND HAULS YOUR HUMAN HALF BACK TO THE DAWN\',\n'],
        ['a harness leak lands in a visible line', MF, '    \'EAT THE TRAFFIC TO HEAL\',\n', '    \'stompcheck.mjs audits the loot table rolls\',\n'],
        ['the demo stops dimming', JX, 'bg-black/55', 'bg-black/0'],
        ['the press prompt stops blinking', JX, 'animate-pulse text-yellow-300', 'opacity-100 text-yellow-300'],
        ['the stomp spares the traffic', SIMF, 'if (Math.abs(c.x - p.x) < STOMP_CAR_X) {', 'if (false) {'],
        ['the tank shrugs off the stomp', SIMF, 'export const STOMP_DMG = 2', 'export const STOMP_DMG = 4'],
        ['the tank charges through the giant', SIMF, 'dist < 620 && dist > STOMP_RANGE', 'dist < 620'],
        ['the walk-over grinds the tank too', SIMF, 'if (streetLanding) {', 'if (true) {'],
        // the sky fight (#6362): each mutant kills a law of the attack run
        ['the hunter never leaves its loft', SIMF, `if (h.reload <= 0 && dist < 640) h.mode = 'dive'`, `if (false) h.mode = 'dive'`],
        ['the strafe band sits above the fist', SIMF, 'export const STRAFE_Y = 320', 'export const STRAFE_Y = 180'],
        ['the strafe run never fires', SIMF, 'if (h.reload <= 0 && dist < 640) {', 'if (false) {'],
        ['the hunter parks at the band forever', SIMF, `if (h.strafeT <= 0) h.mode = 'climb'`, `if (false) h.mode = 'climb'`],
        ['the dive teleports instead of sinking', SIMF, 'h.y += HELI_VY', 'h.y = STRAFE_Y'],
        // the roster rules (#6376): each mutant kills one signature law
        ['the breaker punches for 1', SIMF, 'grog: { punchDmg: 2 }', 'grog: { punchDmg: 1 }'],
        ['the ripsaw heals like anyone', SIMF, 'zarra: { eatHeal: 24 }', 'zarra: { eatHeal: 16 }'],
        ['the moonfang never frenzies', SIMF, 'rule.frenzyHp != null && gs.player.hp <= rule.frenzyHp', 'false'],
        ['the frenzy slows the wolf', SIMF, 'frenzyMove: 1.35', 'frenzyMove: 1'],
        ['the lift moment goes silent again', JX, "case 'lift': if (audible) sfx.lift(); rotorWash(e.x); break", "case 'lift': break"],
        // the signature haul: each mutant kills one law of grab-and-hurl
        ['thrown cars forget gravity', SIMF, 'pr.vy += HURL_G', 'pr.vy += 0'],
        ['the grip reaches across the whole city', SIMF, 'if (d < GRAB_R && d < bd) { best = c; bd = d }', 'if (d < 100000 && d < bd) { best = c; bd = d }'],
        // the in-range tell (#12411): the predicate IS the rule — drop a guard
        // and the tell points at a car the press would not take
        ['the tell points at a car mid-stun', SIMF, 'if (p.held || p.climb || !p.onGround || p.stunT > 0 || p.reverting || gs.end) return null', 'if (p.held || p.climb || !p.onGround || p.reverting || gs.end) return null'],
        ['punching while hauling still swings a fist', SIMF, 'if (p.held) throwHeld(gs)   // a raised car IS the punch — it flies instead', 'if (false) throwHeld(gs)'],
        ['the arc flies over the crowd unhit', SIMF, 'if (Math.abs(c.x - pr.x) < 36 && Math.abs(c.y - 34 - pr.y) < 54) {', 'if (Math.abs(c.x - pr.x) < 0 && Math.abs(c.y - 34 - pr.y) < 54) {'],
        ['the landing blast spares the traffic', SIMF, 'if (Math.abs(c.x - pr.x) < 110) {', 'if (Math.abs(c.x - pr.x) < 0) {'],
        ['the shrinking giant keeps its haul', SIMF, 'p.held = null   // the shrinking giant drops whatever it was hauling', 'p.held = p.held'],
        ['the facades eat the haul again', SIMF, "        // facades eat the military's shells (#6326), not the giant's haul.", "        if (!dead) { const wall = buildingAt(gs, pr.x, pr.y); if (wall >= 0) { damageBuilding(gs, gs.buildings[wall]); dead = true } }\n        // facades eat the military's shells (#6326), not the giant's haul."],
        // the flight is not a still life (#12407): each mutant kills one law
        ['the thrown car flies upright again', SIMF, 'pr.rot += pr.vr', 'pr.rot += 0'],
        ['the arc marks itself on the wrong beat', SIMF, 'if (pr.t % 3 === 0) gs.events.push({ t: \'trail\'', 'if (pr.t % 4 === 0) gs.events.push({ t: \'trail\''],
        ['the tumble is drawn upright again', JX, 'rot: pr.rot, air: true', 'air: true'],
        ['the trail grows a second particle channel', JX, "case 'trail': for (let i = 0; i < 2; i++) debris.push(", "case 'trail': for (let i = 0; i < 2; i++) parts.push("],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { r.check(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [SELF], { encoding: 'utf8' })
        if (res.status !== 0) { died++; r.check(`mutant dies: ${name}`, true) }
        else r.check(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    r.check(`all ${MUTANTS.length} mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

r.exit()
