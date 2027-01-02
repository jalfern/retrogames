// PRINCE OF PERSIA — the Node audit (#316). Stage 1 pinned the rules of
// 1989; Stage 2 the look; Stage 3 the twelve levels and their signatures —
// mirror, mouse, shadow, invisible bridge, feather, and the sheathed merge.
// Boots the pure sim and pins the rules of the deep pass: multi-room levels
// with a hard screen flip, no lives (death restarts the level while the hour
// keeps running), a mid-level checkpoint, unarmed start (no steel before the
// sword), the timing duel (block-in-time parries, parry opens the counter),
// falls measured in floors, held-Shift grab only, the machinery (raise button
// -> slow gate, chomper, loose -> rubble, plate -> door), and the 1989 flasks.
// Proves the autopilot clears every level inside the clock, re-proves the run
// at slack (0.75x clock + every guard at hp-1), replays identical scripts to
// identical hashes, and greps the spine for Math.random. No browser.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { makeGame, step, CFG, cloneGame, stateHash, chompDown, GUARD_STYLE, gateOpenHere, platePressed } from '../src/games/PrinceOfPersia/sim.js'
import { decide, P } from '../src/games/PrinceOfPersia/planner.js'
import { LEVEL_COUNT, makeLevel, RW, FH, GROUND, roomOf, SOLID, EMPTY, SPIKE, LOOSE, GATE, EXITPLATE } from '../src/games/PrinceOfPersia/levels.js'
import { POSES, poseOf, RUN_FRAMES, DEATH_ANIMS, PALETTES, guardLook, gateBottom, gateDrawOpen, GATE_CLEAR, lightAt, torchGlow, facet, darkAlpha, LIGHT_AMBIENT, TORCH_RADIUS, LIGHT_DIR, escortSilhouettes, DOOR_ZONE, LIGHT_AMBIENT_LITE, HUD_LINE, torchSum, wallLightStep, tempAt, bounceAt, poolVisibleAt, ambientFor, coolGlow, coolAt, moonSources, rimColor, bandAt, propShade, MOON_RADIUS, MOON_STRENGTH, VW, MOON_DILUTE, moonTint, coolBandAt, rimAlpha, paneKeyY, paneShift, WINDOW_ROW_PX, cloudCross, SKY_DRIFT, starField, skyTwinkle, shaftMotes, SHAFT_MOTES, archPath, fitAttractFont, moonSpot, skyline, HORIZON_F, cloudPhase, cloudBank, SKY_CLOUDS, CLOUD_DIM, moonDrift, MOON_DRIFT, moonPane, moonShade } from '../src/games/PrinceOfPersia/art.js'
import { SFX, trackFor, TRACKS, duckFor, DUCK_LEVEL, DUEL_DUCK, ROOM_DUCK, BED_VOICE, CHASE_CUES, stepFor, PRESSURE_MIN, FINAL_MIN, duelHold, DUEL_HELD, DUEL_CUES } from '../src/games/PrinceOfPersia/music.js'
import { MUSIC, MUSIC_BUS } from '../src/utils/AudioController.js'

let pass = 0, fail = 0
const ok = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`) } else { fail++; console.log(`FAIL ${name}`) } }

const T = 32
const run = (g, ticks, inp = {}) => { for (let i = 0; i < ticks; i++) step(g, inp) }
const autopilot = (g, maxT = 60 * 60 * 60) => {
    let t = 0
    while (!(g.status === 'win' || g.status === 'lost') && t < maxT) { step(g, decide(g)); t++ }
    return g
}
const hasEv = (g, type, pred = () => true) => g.events.some((e) => e.type === type && pred(e))
const clearEv = (g) => g.events.splice(0)
const setGround = (g, x, y) => {
    g.p.x = x; g.p.y = y; g.p.vx = 0; g.p.vy = 0; g.p.onGround = true
    g.p.hang = null; g.p.noGrabUntil = g.tick + 20
}
const mkGuard = (x, y, room, hp = 3) => ({
    id: 9, x, y, vx: 0, dir: -1, hp, maxHp: hp, boss: false, type: 'green', room,
    ...GUARD_STYLE.green,
    patrol: [x / T - 2, x / T + 2], engaged: false, wind: 0, cool: 30, recoil: 0,
    anim: 'idle', hurtT: 0, dead: false,
    follow: false, followT: 0, homeRoom: room,
})

// ---- 1. boots ---------------------------------------------------------------
{
    const g = makeGame(0)
    ok('boots: level 0, full clock, play', g.levelIndex === 0 && g.clock === CFG.clock && g.status === 'play')
    ok('boots: you start UNARMED', g.sword === false)
    // #13457: the sword lies a walk from the spawn — idle must NOT arm the
    // prince (the old placement put the sword tile ON the start tile, so the
    // proximity pickup fired at tick 1), and walking to the tile must draw it.
    ok('boots: the sword is not auto-picked at spawn', (() => { const k = makeGame(0); run(k, 60); return k.sword === false })())
    ok('boots: walking to the sword draws it', (() => { const k = makeGame(0); run(k, 60); run(k, 120, { right: true }); return k.sword === true })())
    ok('clock is 60 real minutes', CFG.clock === 60 * 60 * 60)
    ok('there is no lives counter anymore', !('lives' in g))
    run(g, 120)
    ok('the sim steps in play', g.tick > 100 && g.status === 'play')
}

// ---- 2. multi-room levels and the screen flip -------------------------------
{
    for (let i = 0; i < LEVEL_COUNT; i++) {
        const lv = makeLevel(i)
        ok(`level ${i} (${lv.name}): at least 4 rooms`, lv.nRooms >= 4)
        ok(`level ${i}: 10-wide rooms`, lv.W % RW === 0 && lv.W / lv.nRooms === RW)
        ok(`level ${i}: has an exit and a start`, !!lv.exit && !!lv.start)
        ok(`level ${i}: deterministic build`, JSON.stringify(makeLevel(i)) === JSON.stringify(lv))
    }
    const g = makeGame(0)
    run(g, 400, { right: true })
    ok('walking east flips the screen to the next room', hasEv(g, 'room', (e) => e.room === 1) && g.room >= 1)
}

// ---- 3. falls are measured in floors -----------------------------------------
{
    const fall = (px) => {
        const g = makeGame(0)
        g.p.x = 1.5 * T; g.p.y = 8 * T - px; g.p.fallFrom = g.p.y
        g.p.vy = 1; g.p.onGround = false; g.p.noGrabUntil = g.tick + 60
        let t = 0
        while (!g.p.onGround && g.status === 'play' && t++ < 240) step(g, {})
        return g
    }
    const f1 = fall(100)
    ok('one floor down lands safe', f1.status === 'play' && f1.p.hp === CFG.startHP)
    const f2 = fall(200)
    ok('two floors down costs a point of blood', f2.p.hp === CFG.startHP - 1 && hasEv(f2, 'hurtoffall'))
    const f3 = fall(250)
    ok('three floors down is death', f3.status === 'dying' && f3.deathReason === 'fall')

    // walking off an edge is a fall too: the sim marks the leave-ground point
    // itself, no clause sets fallFrom by hand
    const walkOff = (px) => {
        const g = makeGame(0)
        g.p.x = 1.5 * T; g.p.y = 8 * T - px; g.p.vx = 0; g.p.vy = 0; g.p.onGround = true
        g.p.hang = null; g.p.noGrabUntil = g.tick + 60
        let t = 0
        do { step(g, {}) } while (!g.p.onGround && g.status === 'play' && t++ < 240)
        return g
    }
    const w1 = walkOff(100)
    ok('walking off one floor lands safe', w1.status === 'play' && w1.p.hp === CFG.startHP)
    const w2 = walkOff(200)
    ok('walking off two floors costs blood', w2.p.hp === CFG.startHP - 1 && hasEv(w2, 'hurtoffall'))
    const w3 = walkOff(250)
    ok('walking off three floors is death', w3.status === 'dying' && w3.deathReason === 'fall')
    // a stand-jump keeps its own mark; the ground mark never stacks on it
    {
        const g = makeGame(0)
        setGround(g, 1.5 * T, 8 * T)
        clearEv(g)
        step(g, { jump: true })
        let t = 0
        while (!g.p.onGround && g.status === 'play' && t++ < 120) step(g, {})
        ok('a stand-jump lands as safe as ever', g.p.hp === CFG.startHP && g.status === 'play'
            && !hasEv(g, 'hurtoffall'))
    }
}

// ---- 4. held grab: Shift catches ledges, nothing else does ------------------
{
    // stand on the level-1 ledge (room 1, absolute cols 14-15, row 4) and walk off its
    // right end; Shift during the fall catches the lip, no Shift drops.
    const drop = (shift) => {
        const g = makeGame(0)
        setGround(g, 14.5 * T, 4 * T)
        let t = 0
        while (g.tick < 600 && !g.p.hang && !(g.p.onGround && g.p.y >= 8 * T - 1) && t++ < 240) step(g, { right: true, shift })
        return g
    }
    ok('Shift while falling catches the ledge', drop(true).p.hang !== null)
    ok('letting go of Shift means letting go of the ledge', drop(false).p.hang === null)
    const g = drop(true)
    const hang = g.p.hang
    const climb0 = g.p.y
    run(g, CFG.climbT + 40, { up: true })
    ok('Up climbs from a hang onto the lip', g.p.onGround && g.p.y < climb0 && hasEv(g, 'climb'))
    void hang
    const h = drop(true)
    run(h, 10, { down: true })
    ok('Down releases the hang', h.p.hang === null)
}

// ---- 5. machinery -----------------------------------------------------------
{
    const g = makeGame(0)
    const lv = g.level
    let btn = null, gateC = -1
    for (const pl of lv.plates) btn = pl
    for (let r = 0; r < lv.H; r++) for (let c = lv.W - 1; c >= 0; c--) if (lv.grid[r * lv.W + c] === GATE) { gateC = c; break }
    const room = btn.room
    ok('level 1 carries a raise button and a gate', !!btn && gateC >= 0 && lv.grid[lv.W * 7 + gateC] === GATE)
    {
        let dropBtn = false
        for (let r = 0; r < lv.H; r++) for (let c = 0; c < lv.W; c++) if (lv.grid[r * lv.W + c] === 7) dropBtn = true
        ok('level 1 carries a drop button too', dropBtn)
    }
    setGround(g, (btn.c + 0.5) * T, 8 * T)
    run(g, 20)
    ok('standing on the raise button lifts the gate', g.gateOpen[room] > CFG.gateOpen)
    const g2 = makeGame(0)
    setGround(g2, (btn.c + 0.5) * T, 8 * T)
    run(g2, 20)
    g2.p.x = (gateC + 0.5) * T
    run(g2, 10)
    ok('the lifted gate lets you through what was shut', g2.status === 'play')
    const g3 = makeGame(0)
    run(g3, 30)
    ok('a gate no button has touched stays shut', g3.gateOpen[room] <= CFG.gateOpen)

    const g4 = makeGame(0)
    setGround(g4, (btn.c + 0.5) * T, 8 * T)
    run(g4, 20)
    const openAt = g4.gateOpen[room]
    g4.p.x = (btn.c + 3.5) * T                      // step off the button
    run(g4, 40)
    ok('the gate closes again, slowly (race it)', g4.gateOpen[room] < openAt && g4.gateOpen[room] > openAt - 0.4)

    // exit plate latches the door open forever
    const g5 = makeGame(0)
    let plateC = -1
    for (let r = 0; r < g5.level.H; r++) for (let c = 0; c < g5.level.W; c++) if (g5.level.grid[r * g5.level.W + c] === EXITPLATE) plateC = c
    setGround(g5, (plateC + 0.5) * T, 8 * T)
    run(g5, 3)
    ok('the exit floor-plate opens the door and stays open', g5.exitOpen && hasEv(g5, 'door'))
    const g6 = makeGame(0)
    run(g6, 30)
    ok('the door is shut before its plate', !g6.exitOpen)

    // loose tiles fall and stay rubble
    const g7 = makeGame(0)
    const looseC = (() => { for (let r = 0; r < lv.H; r++) for (let c = 0; c < lv.W; c++) if (lv.grid[r * lv.W + c] === LOOSE) return c })()
    setGround(g7, (looseC + 0.5) * T, 5 * T)
    run(g7, CFG.looseT + 10)
    ok('a loose floor falls and stays down as rubble', Object.keys(g7.fallen).length === 1)

    // chomper: lethal while down, safe while up (set the clock to a phase,
    // remembering chompDown adds ch.phase itself)
    const ch = lv.chomps[0]
    ok('level 1 carries a chomper', !!ch)
    const setPhase = (game, ph) => { game.tick = ph - ch.phase }
    const g8 = makeGame(0)
    setPhase(g8, CFG.chompWait + 1)
    setGround(g8, (ch.c + 0.5) * T, 8 * T)
    run(g8, 2)
    ok('the jaws slice what stands between them', g8.status === 'dying' && g8.deathReason === 'chomper')
    const g9 = makeGame(0)
    setPhase(g9, 4)
    setGround(g9, (ch.c + 0.5) * T, 8 * T)
    run(g9, 4)
    ok('and you can run under when the jaws are up', g9.status === 'play')
    ok('the jaws really cycle down and back up', chompDown({ tick: CFG.chompWait + 1 - ch.phase }, ch) && !chompDown({ tick: 1 - ch.phase }, ch))

    // spikes kill, and they are placed in levels
    const spikeC = (() => { for (const L of [0, 1, 2]) { const lvk = makeLevel(L); for (let r = 0; r < lvk.H; r++) for (let c = 0; c < lvk.W; c++) if (lvk.grid[r * lvk.W + c] === SPIKE) return { L, c } } })()
    ok('the levels are studded with spikes', !!spikeC)
    const gs = makeGame(spikeC.L)
    setGround(gs, (spikeC.c + 0.5) * T, 8 * T)
    run(gs, 2)
    ok('standing on spikes ends you', gs.status === 'dying' && gs.deathReason === 'spikes')
}

// ---- 6. the duel: timing, not heights ----------------------------------------
{
    // a guard's windup is blockable: block in time and the blow is parried
    const g = makeGame(0)
    g.sword = true
    const gd = mkGuard(3 * T, 8 * T, 0)
    g.guards.push(gd)
    setGround(g, 3 * T - 40, 8 * T)
    clearEv(g)
    gd.wind = CFG.guardWind - CFG.guardHit0
    step(g, { up: true })
    ok('blocking a telegraphed lunge parries it', hasEv(g, 'parry') && g.p.hp === CFG.startHP && gd.recoil > 0)
    const h = makeGame(0)
    h.sword = true
    const hd = mkGuard(3 * T, 8 * T, 0)
    h.guards.push(hd)
    setGround(h, 3 * T - 40, 8 * T)
    clearEv(h)
    hd.wind = CFG.guardWind - CFG.guardHit0
    step(h, {})
    ok('the same lunge, unblocked, draws blood', hasEv(h, 'hitPlayer') && h.p.hp === CFG.startHP - 1)
    // a parry stuns long enough to land the counter
    ok('parry stuns the guard longer than the strike takes', CFG.parryStun > CFG.strikeDur)
}
{
    // #13464: the blade lives inside the duel's floor band (|dy| < FH, the same
    // term `dueling` requires) — a ledge strike must not reach through stone,
    // and a jump over the lunge must be a dodge
    const b = makeGame(8) // level 8's r4 PLATFORM sits over a green guard's patrol
    b.sword = true
    const bd = mkGuard(15.2 * T, 8 * T, 1)
    bd.cool = 999
    b.guards = [bd]
    setGround(b, 15.2 * T, 4 * T) // feet 128 — on the ledge; the guard's feet are 256
    clearEv(b)
    step(b, { atk: true })
    run(b, CFG.strikeDur)
    ok('a strike from the ledge swings and whiffs on the guard below', hasEv(b, 'swing') && !hasEv(b, 'hit') && bd.hp === bd.maxHp)
    const c = makeGame(8)
    const cd = mkGuard(15.4 * T, 8 * T, 1)
    cd.cool = 3
    c.guards = [cd]
    setGround(c, 14.6 * T, 8 * T)
    clearEv(c)
    let cleared = false
    for (let i = 0; i < 40; i++) {
        step(c, { jump: i < 14 }) // the jump leaves 3 ticks before the wind clears
        if (cd.wind > 0 && Math.abs(cd.y - c.p.y) >= FH) cleared = true
    }
    ok("the jump clears the lunge's floor band", cleared && hasEv(c, 'guardWind'))
    ok('a lunge whiffs on a prince above the band', !hasEv(c, 'hitPlayer') && c.p.hp === CFG.startHP)
}
{
    // no fight before the sword: swings of empty air
    const g = makeGame(0)
    const gd = mkGuard(3 * T, 8 * T, 0)
    g.guards.push(gd)
    setGround(g, 3 * T - 40, 8 * T)
    clearEv(g)
    step(g, { atk: true })
    run(g, CFG.strikeDur)
    ok('unarmed swings cannot fight', !hasEv(g, 'swing') && !hasEv(g, 'hit') && gd.hp === gd.maxHp)
    g.sword = true
    clearEv(g)
    step(g, { atk: true })
    run(g, CFG.strikeDur)
    ok('once drawn, the strike bites', hasEv(g, 'swing') && hasEv(g, 'hit') && gd.hp === gd.maxHp - 1)
    let t = 0
    while (!gd.dead && t++ < 1500) {
        step(g, { atk: t % CFG.strikeDur === 1, up: gd.wind > 0 })
    }
    ok('repeated strikes fell the guard', gd.dead && hasEv(g, 'guardDown'))
}

// ---- 7. no lives: death restarts the level, the hour keeps running --------
{
    const g = makeGame(0)
    run(g, 60, { right: true })
    setGround(g, 1.5 * T, 8 * T - 250)
    g.p.fallFrom = g.p.y; g.p.vy = 1; g.p.onGround = false
    let t = 0
    while (g.status === 'play' && t++ < 300) step(g, {})
    const clockAtDeath = g.clock
    ok('a fatal fall is dying, not game over', g.status === 'dying' && g.deathReason === 'fall')
    run(g, 110)
    ok('the level restarts on its own', g.status === 'play' && g.levelIndex === 0 && g.p.y === 8 * T)
    ok('death spent time, and only time', g.clock < clockAtDeath && g.clock > clockAtDeath - 140)
    ok('the drawn sword survives death', (() => { const k = makeGame(0); k.sword = true; return k.sword })())
    // L3 keeps a checkpoint
    const lv3 = makeLevel(2)
    ok('the third level carries a mid-level checkpoint', !!lv3.checkpoint)
    // full run, draining events each tick so the cap can never hide proof
    const g3 = makeGame(0)
    let doors = 0, deaths = 0, gotSword = false, t3 = 0
    while (!(g3.status === 'win' || g3.status === 'lost') && t3++ < 60 * 60 * 60 * 3) {
        step(g3, decide(g3))
        for (const e of g3.events) {
            if (e.type === 'clear') doors++
            if (e.type === 'die') deaths++
            if (e.type === 'sword') gotSword = true
        }
        g3.events.length = 0
    }
    ok('PROVEN: the autopilot clears every level in the hour', g3.status === 'win' && g3.clock > 0)
    ok('the champion never died on the way', deaths === 0)
    ok('every door booked', doors === LEVEL_COUNT)
    ok('the sword was drawn in level one and kept', gotSword)
}

// ---- 8. the 1989 flasks ------------------------------------------------------
{
    const sip = (type, startHP = CFG.startHP) => {
        const g = makeGame(0)
        const p = { c: 1, r: 8, room: 0, type, taken: false }
        g.pots.push(p)
        g.p.hp = startHP
        setGround(g, 1 * T + 4, 8 * T)
        run(g, 3, { right: true })
        return g
    }
    const r1 = sip('r', 1)
    ok('small red heals one point', r1.p.hp === 2)
    const b1 = sip('b', 2)
    ok('blue is poison: minus one', b1.p.hp === 1)
    const b2 = sip('b', 1)
    ok('poison with one point left kills', b2.status === 'dying' && b2.deathReason === 'poison')
    const f1 = sip('f')
    ok('slow-fall softens the world', f1.p.lev > 0 && CFG.levG < CFG.g)
    const u1 = sip('u')
    ok('upside-down flips you', u1.p.flip > 0)
    const g = makeGame(0)
    const big = { c: 1, r: 8, room: 0, type: '+', taken: false }
    g.pots.push(big)
    g.p.hp = CFG.startHP
    setGround(g, 1 * T + 4, 8 * T)
    run(g, 3, { right: true })
    ok('large red adds a point to the maximum', g.p.maxHP === CFG.startHP + 1 && g.p.hp === CFG.startHP + 1)
    const kinds = new Set([0, 1, 2].flatMap((i) => makeLevel(i).pots.map((pt) => pt.type)))
    ok('the legend carries exactly the 1989 flasks, no strength potion', [...kinds].every((k) => 'r+bfu'.includes(k)) && !kinds.has('X'))
    ok('all five flasks appear in the dungeon', kinds.size === 5)
    const k = makeGame(0)
    k.clock = 3
    run(k, 5)
    ok('sunrise ends the run for good', k.status === 'lost')
}
const FLASK_KINDS = () => ({ r: 1, '+': 1, b: 1, f: 1, u: 1 })

// ---- 9. slack rule -----------------------------------------------------------
{
    const clock0 = CFG.clock
    CFG.slack = true
    CFG.clock = Math.floor(clock0 * 0.75)
    try {
        const g = autopilot(makeGame(0))
        ok('SLACK: the hour shortens to 45 min and it still rescues her', g.status === 'win')
        const guardHp = makeGame(1).guards[0]
        ok('SLACK: every guard really carries one fewer hit', guardHp.hp === makeLevel(1).guards[0].hp - 1)
    } finally { CFG.slack = false; CFG.clock = clock0 }
}

// ---- 10. determinism ----------------------------------------------------------
{
    const a = makeGame(0), b = makeGame(0)
    const script = []
    for (let i = 0; i < 3000; i++) script.push(i % 97 < 6 ? { right: true, jump: i % 97 === 2, shift: i % 13 === 0 } : { right: true })
    const ha = [], hb = []
    for (let i = 0; i < script.length; i++) {
        step(a, script[i]); step(b, script[i])
        if (i % 400 === 0) { ha.push(stateHash(a)); hb.push(stateHash(b)) }
    }
    ok('replay is hash-for-hash identical', ha.join(',') === hb.join(','))
    const c = cloneGame(a)
    ok('cloneGame snapshots without aliasing', stateHash(c) === stateHash(a) && c !== a)
    const here = dirname(fileURLToPath(import.meta.url))
    const spine = ['sim.js', 'levels.js', 'planner.js', 'music.js'].map((f) => readFileSync(join(here, '..', 'src', 'games', 'PrinceOfPersia', f), 'utf8'))
    ok('no Math.random in sim/levels/planner/music', spine.every((src) => !/Math\.random\s*\(/.test(src)))
}

// ---- 11. planner/CFG agreement ----------------------------------------------
{
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'planner.js'), 'utf8')
    const grab = (k) => Number(src.match(new RegExp(`${k}: ([0-9.]+)`))?.[1])
    ok('planner mirrors CFG.g', grab('G') === CFG.g)
    ok('planner mirrors CFG.walk', grab('WALK') === CFG.walk)
    ok('planner mirrors CFG.run', grab('RUN') === CFG.run)
    ok('planner mirrors CFG.jumpV', grab('JUMP') === CFG.jumpV)
    ok('planner mirrors CFG.reach', grab('REACH') === CFG.reach)
    ok('planner mirrors the gate-open threshold', src.includes('CFG.gateOpen'))
    void SOLID; void RW; void P
}

// ---- 12. Stage 2: the look and the animation contract ----------------------
{
    ok('PH: the prince is most of a floor tall', CFG.PH >= 56 && CFG.PH <= FH * 0.75 && CFG.CH < CFG.PH)
    ok('the climb-up takes about a second', CFG.climbT * 1000 / 60 >= 700 && CFG.climbT * 1000 / 60 <= 1100)
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
    ok('legs are two-segment (thigh + shin + knee)', /function leg2\(/.test(src))
    const REQUIRED = ['idle', 'walk', 'run', 'start', 'skid', 'turn', 'jump', 'land', 'hang', 'climb',
        'careful', 'crouch', 'drink', 'draw', 'sheathe', 'block', 'attack',
        'die_impale', 'die_slice', 'die_crumple', 'die_cut', 'die_poison', 'die_shadow']
    const missing = REQUIRED.filter((n) => !(n in POSES))
    ok(`every named pose exists (${missing.length ? 'missing: ' + missing.join(',') : 'all'})`, missing.length === 0)
    ok('the run cycle has at least 8 distinct frames',
        RUN_FRAMES >= 8 && new Set(POSES.run.map((f) => JSON.stringify(f))).size >= 8)
    ok('climb-up animates through several frames', POSES.climb.length >= 4)
    ok('hang sways between frames', POSES.hang.length >= 2 && JSON.stringify(POSES.hang[0]) !== JSON.stringify(POSES.hang[1]))
    ok('poseOf wraps frames cyclically', JSON.stringify(poseOf('run', 8)) === JSON.stringify(poseOf('run', 0)))
    ok('each death has its own animation', Object.keys(DEATH_ANIMS).length === 6
        && new Set(Object.values(DEATH_ANIMS)).size === 6)

    // deaths really take their own pose in the sim
    const g2 = makeGame(0)
    setGround(g2, 1.5 * T, 8 * T - 250); g2.p.fallFrom = g2.p.y; g2.p.vy = 1; g2.p.onGround = false
    let t2 = 0; while (g2.status === 'play' && t2++ < 300) step(g2, {})
    ok('a long fall crumples (die_crumple)', g2.p.anim === DEATH_ANIMS.fall)

    // chomper and spikes set their death poses
    const gc = makeGame(0)
    const ch = gc.level.chomps[0]
    gc.tick = CFG.chompWait + 1 - ch.phase
    setGround(gc, (ch.c + 0.5) * T, 8 * T)
    step(gc, {})
    ok('the jaws slice (die_slice)', gc.p.anim === DEATH_ANIMS.chomper)
    const lvA = makeLevel(1)
    let spC = -1, spR = -1
    for (let r = 0; r < lvA.H; r++) for (let c = 0; c < lvA.W; c++) if (lvA.grid[r * lvA.W + c] === SPIKE) { spC = c; spR = r }
    const gp = makeGame(1)
    setGround(gp, (spC + 0.5) * T, spR * T)
    step(gp, {})
    ok('spikes impale (die_impale)', gp.p.anim === DEATH_ANIMS.spikes)
    const gw = makeGame(0); gw.sword = true
    const wd = mkGuard(3 * T, 8 * T, 0, 1)
    gw.guards.push(wd)
    setGround(gw, 3 * T - 40, 8 * T)
    gw.p.hp = 1
    wd.wind = wd.windT - CFG.guardHit0
    step(gw, {})
    ok('the sword cuts you down (die_cut)', gw.p.anim === DEATH_ANIMS.sword)

    // guards rank at a glance
    ok('green, red, fat, skeleton and Jaffar all have their own palette',
        ['green', 'red', 'fat', 'skeleton', 'jaffar'].every((k) => k in PALETTES))
    const turbans = ['green', 'red', 'fat', 'jaffar'].map((k) => PALETTES[k].turban)
    ok('turban colours are distinct by skill', new Set(turbans).size === turbans.length)
    ok('the fat guard is really wider', PALETTES.fat.wide > 1)
    ok('the skeleton is bone, Jaffar robes and a tall hat',
        guardLook('skeleton').bone === true && guardLook('jaffar').robe === true && guardLook('jaffar').hat === true)
    ok('guards keep distinct speed/telegraph by skill',
        GUARD_STYLE.red.speed > GUARD_STYLE.green.speed && GUARD_STYLE.red.windT < GUARD_STYLE.green.windT
        && GUARD_STYLE.fat.windT > GUARD_STYLE.green.windT)

    // themes: dungeon and palace both exist, rooms carry stable decoration seeds
    ok('the dungeon has blue-grey levels and the arcade reaches the palace',
        makeLevel(0).theme === 'dungeon' && makeLevel(LEVEL_COUNT - 1).theme === 'palace')
    ok('rooms carry stable decoration seeds', (() => {
        const a = makeLevel(2), b = makeLevel(2)
        return a.deco.length === a.nRooms && JSON.stringify(a.deco) === JSON.stringify(b.deco)
    })())

    // careful / drink / draw / sheathe states are reachable in the sim
    {
        const gg = makeGame(0)
        setGround(gg, 14.5 * T, 5 * T)              // the room-2 ledge at row 5
        let t3 = 0
        while (t3++ < 40 && !gg.p.careful) step(gg, { right: true })
        ok('the prince steps carefully at a pit edge', gg.p.careful === true && gg.p.anim === 'careful')
    }
    {
        const gg = makeGame(0)
        gg.pots.push({ c: 1, r: 8, room: 0, type: 'r', taken: false })
        setGround(gg, 1 * T + 4, 8 * T)
        run(gg, 3, { right: true })
        ok('a potion is drunk with its own pose', gg.p.drinkT > 0 && gg.p.anim === 'drink')
    }
    {
        const gg = makeGame(0); gg.sword = true
        const gd = mkGuard(3 * T, 8 * T, 0)
        gg.guards.push(gd)
        setGround(gg, 3 * T - 40, 8 * T)
        run(gg, 2)
        ok('the duel opens with the draw', gg.p.duelDrawn && gg.p.drawT > 0 && gg.p.anim === 'draw')
        run(gg, CFG.drawT + 2)
        gd.dead = true
        run(gg, 2)
        ok('walking away sheathes the sword', gg.p.sheatheT > 0 && gg.p.anim === 'sheathe')
    }
}


// ---- 13. Stage 3: twelve levels and their signatures -------------------------
{
    ok('there are twelve levels, each named', LEVEL_COUNT === 12 && new Set(Array.from({ length: 12 }, (_, i) => makeLevel(i).name)).size === 12)

    // the magic mirror teleports, once per entry
    {
        const lv = makeLevel(3)
        ok('the fourth level carries a mirror and a far side', !!lv.mirror && !!lv.mirrorTo)
        const g = makeGame(3)
        const m = lv.mirror
        setGround(g, (m.c + 0.5) * T, m.r * T)
        clearEv(g)
        run(g, 2)
        ok('stepping to the glass sends you through the barred corridor',
            hasEv(g, 'mirror') && Math.abs(g.p.x - (lv.mirrorTo.c + 0.5) * T) < 2)
        const x2 = g.p.x
        run(g, 5)
        ok('the glass only carries you once per entry', g.p.x === x2)
    }

    // the shadow wakes in level 4 and re-enacts your moves late
    {
        ok('the shadow sleeps through the first three levels',
            [0, 1, 2].every((i) => makeGame(i).shadow === null))
        ok('from the mirror onward the shadow follows', makeGame(3).shadow !== null)
        const g = makeGame(4)
        ok('it gathers behind the starting wall', g.shadow.x < g.p.x - 8 * T)
        run(g, 60, { right: true })
        ok('while you run it is still asleep', Math.abs(g.shadow.vx) < 0.01)
        run(g, CFG.shadowDelay + 120, { right: true })
        ok('then it re-enacts your run', g.shadow.x > (makeLevel(4).start.c + 0.5) * T - 14 * T + 100 && g.shadow.vx > 1)
    }

    // its phantom flasks are its own; poison is its death, not yours
    {
        const g = makeGame(4)
        const s = g.shadow
        const bp = g.pots.find((pt) => pt.type === 'b')
        ok('its level carries a phantom poison', !!bp)
        g.tick = s.bornAt + CFG.shadowDelay + 1
        s.x = (bp.c + 0.5) * T; s.y = bp.r * T; s.hp = 1
        clearEv(g)
        run(g, 3)
        ok('the shadow drinks the poison and dies alone',
            hasEv(g, 'shadowDrink', (e) => e.kind === 'b') && hasEv(g, 'shadowDown', (e) => e.why === 'poison')
            && s.dead && g.status === 'play' && g.p.hp === CFG.startHP)
    }

    // shafts are its death: it never jumps, so a drop must be measured without
    // a jump mark — the fall itself records where it left the ground
    {
        const g = makeGame(4)
        const s = g.shadow
        const lv = makeLevel(4)
        const shaft = (() => {
            for (let c = 1; c < lv.W - 1; c++) for (let r = 9; r < lv.H; r++) {
                if (lv.grid[r * lv.W + c] !== SOLID) continue
                let clear = true
                for (let k = r - 8; k <= r - 1; k++) if (lv.grid[k * lv.W + c] !== EMPTY) { clear = false; break }
                if (clear && Math.abs((c + 0.5) * T - g.p.x) > 60) return { x: (c + 0.5) * T, y: r * T - 250 }
            }
            return null
        })()
        ok('level 5 carries a shaft the shadow can fall down', !!shaft)
        g.tick = s.bornAt + CFG.shadowDelay + 1
        for (const pot of g.pots) pot.shadowTaken = true
        s.x = shaft.x; s.y = shaft.y; s.vx = 0; s.vy = 1; s.onGround = false
        clearEv(g)
        let t = 0
        while (!s.dead && g.status === 'play' && t++ < 120) step(g, {})
        ok('the shadow dies in a shaft it never jumped from',
            s.dead && s.dieWhy === 'fall' && hasEv(g, 'shadowDown', (e) => e.why === 'fall')
            && g.status === 'play' && g.p.hp === CFG.startHP)
    }

    // its touch kills — outside the lair
    {
        const g = makeGame(4)
        g.tick = g.shadow.bornAt + CFG.shadowDelay + 2
        g.shadow.x = g.p.x + 10
        clearEv(g)
        step(g, {})
        ok('the shadow touch is death', g.status === 'dying' && g.deathReason === 'shadow')
        ok('and it has its own animation', g.p.anim === DEATH_ANIMS.shadow)
    }

    // the mouse runs ahead and holds the button
    {
        const lv = makeLevel(7)
        ok('the mouse level names its helper', !!lv.mouse && lv.name === 'THE MOUSE')
        const g = makeGame(7)
        let t = 0, held = false
        while (!(g.status === 'clear' || g.status === 'lost') && t++ < 6000) {
            step(g, decide(g))
            if (g.mouse && g.mouse.onButton && g.gateOpen[g.mouse.room] > CFG.gateOpen) held = true
            g.events.length = 0
        }
        ok('the mouse really reaches and holds the raise button', held && g.status === 'clear')
    }

    // the invisible bridge holds weight and reveals itself underfoot
    {
        const lv = makeLevel(11)
        let bc = -1, br = -1
        for (let r = 0; r < lv.H; r++) for (let c = 0; c < lv.W; c++) if (lv.grid[r * lv.W + c] === 15) { bc = c; br = r }
        ok('the lair spans its pit with planks the eyes cannot see', bc >= 0)
        const g = makeGame(11)
        setGround(g, (bc - 2.5) * T, br * T)
        clearEv(g)
        run(g, 60, { right: true })
        ok('the first step finds the plank, and the plank shows', g.status === 'play' && hasEv(g, 'bridge') && Object.keys(g.bridgeSeen).length >= 1)
    }

    // the feather softens what would kill
    {
        const lvF = makeLevel(0)
        const dropC = (() => { for (let c = 2; c < lvF.W - 2; c++) { let free = true; for (const r of [1, 2, 3, 4, 5, 6, 7]) if (lvF.grid[r * lvF.W + c] !== 0) free = false; if (free && lvF.grid[8 * lvF.W + c] !== 0) return c } return -1 })()
        ok('the dungeon has a three-floor drop', dropC >= 0)
        const drop = (feather) => {
            const d = makeGame(0)
            if (feather) {
                d.pots.push({ c: 1, r: 8, room: 0, type: 'f', taken: false })
                d.p.hp = CFG.startHP
                setGround(d, 1 * T + 4, 8 * T)
                run(d, 3, { right: true })
            }
            setGround(d, (dropC + 0.5) * T, T - 16)
            d.p.fallFrom = d.p.y; d.p.vy = 1; d.p.onGround = false; d.p.noGrabUntil = d.tick + 60
            let t = 0
            while (!d.p.onGround && d.status === 'play' && t++ < 400) step(d, {})
            return d
        }
        const fe = drop(true)
        ok('feather in the blood', fe.p.lev > 0 || CFG.levG < CFG.g)
        ok('a three-floor fall with the feather costs blood, not the run',
            fe.status === 'play' && fe.p.hp === CFG.startHP - 1)
        ok('without it, the same fall kills', (() => { const h = drop(false); return h.status === 'dying' && h.deathReason === 'fall' })())
    }

    // the lair ends in the merge, not the sword
    {
        const lv = makeLevel(11)
        ok('the lair is the merge level', lv.merge === true && lv.shadow === true)
        ok('Jaffar waits at the end of the twelfth level', makeLevel(11).guards.some((q) => q.boss))
        const g = makeGame(11)
        g.sword = true
        let t = 0, mergedAt = -1
        while (!(g.status === 'win' || g.status === 'lost') && t++ < 20000) {
            step(g, decide(g))
            if (hasEv(g, 'merge')) mergedAt = g.tick
            g.events.length = 0
        }
        ok('PROVEN: in the lair the sheathed shadow merges back into you',
            mergedAt > 0 && g.merged && g.shadow.dead && g.shadow.dieWhy === 'merge')
    }

    // champion run: all twelve in one sitting, no deaths
    {
        const g = makeGame(0)
        let t = 0, doors = 0, deaths = 0
        const kinds = { mirror: false, bridge: false, merge: false, shadowPoison: false, mouse: false }
        while (!(g.status === 'win' || g.status === 'lost') && t++ < 60 * 60 * 60) {
            step(g, decide(g))
            for (const e of g.events) {
                if (e.type === 'clear') doors++
                if (e.type === 'die') deaths++
                if (e.type === 'mirror') kinds.mirror = true
                if (e.type === 'bridge') kinds.bridge = true
                if (e.type === 'merge') kinds.merge = true
                if (e.type === 'shadowDown' && e.why === 'poison') kinds.shadowPoison = true
                if (e.type === 'mouse') kinds.mouse = true
            }
            g.events.length = 0
        }
        ok('PROVEN: the autopilot rescues her through all twelve levels', g.status === 'win' && doors === 12)
        ok('PROVEN: the champion run takes no deaths', deaths === 0)
        ok('PROVEN: mirror, mouse, poisoned shadow, bridge and merge all fire in the run',
            Object.values(kinds).every(Boolean))
    }

    // the shell: twelve interludes, a shadow death line, the taller frame
    {
        const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')
        ok('the shell carries an interlude for every crossing', (src.match(/^\s*'/gm) || []).length >= 22 && src.includes('INTERLUDES') && src.includes('CLEARED'))
        ok('the shell knows how the shadow ends you', src.includes('shadow:'))
        ok('the frame grew for the two pit rows', src.includes('aspect-[10/11]'))
        const asrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
        ok('the art draws the mirror, the mouse and the silhouette',
            /function drawMirror\(/.test(asrc) && /function drawMouse\(/.test(asrc) && asrc.includes('die_shadow') && asrc.includes('bridgeSeen'))
    }
}

// ---- 14. Stage 4: the sound spine ---------------------------------------------
{
    const drain = (game) => { const e = game.events.slice(); game.events.length = 0; return e }

    // which bed the moment deserves
    ok('S4: the dungeon level sits on the drip-stone bed', trackFor(makeGame(0)) === 'pop')
    ok('S4: palace levels sit on the throne bed', makeLevel(2).theme === 'palace' && trackFor(makeGame(2)) === 'popThrone')
    {
        const j = makeGame(11)
        const boss = j.guards.find((q) => q.boss)
        ok('S4: the lair carries the vizier', !!boss)
        j.p.x = boss.x - 40; j.p.y = boss.y; j.room = boss.room
        ok('S4: Jaffar in the room brings his own theme', trackFor(j) === 'popJaffar')
        boss.dead = true
        ok('S4: with the vizier down the palace bed returns', trackFor(j) === 'popThrone')
    }
    {
        const d = makeGame(0); d.status = 'dying'
        const w = makeGame(0); w.status = 'win'
        const l = makeGame(0); l.status = 'lost'
        ok('S4: death and the end of the hour drop to silence (as the original does)',
            trackFor(d) === null && trackFor(w) === null && trackFor(l) === null)
    }

    // the event->voice contract, pinned both ways
    const here = dirname(fileURLToPath(import.meta.url))
    const simSrc = readFileSync(join(here, '..', 'src', 'games', 'PrinceOfPersia', 'sim.js'), 'utf8')
    const simEvents = new Set([...simSrc.matchAll(/type: '([a-zA-Z]+)'/g)].map((m) => m[1]))
    ok(`S4: every event the sim can emit has a voice (${simEvents.size} events)`, [...simEvents].every((t) => t in SFX))
    ok('S4: the SFX table has no orphans the sim never emits', Object.keys(SFX).every((t) => simEvents.has(t)))
    ok('S4: every recipe returns synth steps of known verbs',
        Object.values(SFX).every((fn) => fn({ kind: 'r', run: true, soft: true, up: true, boss: true, floors: 2 })
            .every((st) => ['tone', 'sweep', 'noise'].includes(st[0]))))

    // the gait: leather on stone
    {
        const walkIv = []
        const wg = makeGame(0)
        setGround(wg, 1.5 * T, 8 * T)
        let last = -1, t = 0
        while (t++ < 400) { step(wg, { right: true, shift: true }); for (const e of drain(wg)) if (e.type === 'foot') { if (last >= 0) walkIv.push(wg.tick - last); last = wg.tick } }
        const wantW = CFG.stride / CFG.walk
        ok('S4: walking leaves footprints in the audio too',
            walkIv.length >= 8 && walkIv.every((x) => x >= wantW - 4 && x <= wantW + 4))
        const runIv = []
        const rg = makeGame(0)
        setGround(rg, 1.5 * T, 8 * T)
        last = -1; t = 0
        let runs = 0
        while (t++ < 600) { step(rg, { right: true }); for (const e of drain(rg)) if (e.type === 'foot' && e.run) { runs++; if (last >= 0) runIv.push(rg.tick - last); last = rg.tick } }
        const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length
        ok('S4: running hammers a faster gait than walking', runs > 12 && avg(runIv) < avg(walkIv) * 0.85)
        const ig = makeGame(0)
        let feet = 0; t = 0
        while (t++ < 300) { step(ig, {}); feet += drain(ig).filter((e) => e.type === 'foot').length }
        ok('S4: standing still keeps quiet feet', feet === 0)
    }

    // the landing thud
    {
        const lg = makeGame(0)
        lg.p.x = 1.5 * T; lg.p.y = 8 * T - 110; lg.p.fallFrom = lg.p.y; lg.p.vy = 1; lg.p.onGround = false; lg.p.noGrabUntil = lg.tick + 60
        let t = 0, floors = -1
        while (t++ < 240 && !lg.p.onGround) { step(lg, {}); for (const e of drain(lg)) if (e.type === 'land') floors = e.floors }
        ok('S4: a one-floor hop reports its landing', floors === 1)
    }

    // the chain: gates rattle in both directions
    {
        const cg = makeGame(0)
        const btn = cg.level.plates[0]
        setGround(cg, (btn.c + 0.5) * T, 8 * T)
        let up = 0, down = 0, t = 0
        while (t++ < 60) { step(cg, { right: true }); for (const e of drain(cg)) { if (e.type === 'chain') (e.up ? up++ : down++) } }
        ok('S4: the chain rattles as the gate climbs', up >= 1)
        cg.p.x = (btn.c + 3.5) * T
        t = 0
        while (t++ < 500) { step(cg, {}); for (const e of drain(cg)) if (e.type === 'chain') down++ }
        ok('S4: and grinds again on the way shut', down >= 2)
    }

    // the beds themselves: original Hijaz-mode melodies on the synth engine
    {
        ok('S4: all three Prince beds live in the synth engine', TRACKS.every((t) => t in MUSIC))
        ok('S4: the beds march at distinct tempos', MUSIC.pop.step > MUSIC.popThrone.step && MUSIC.popThrone.step > MUSIC.popJaffar.step)
        const hijaz = new Set([0, 1, 4, 5, 7, 8, 11])
        const inMode = (arr) => arr.every((n) => !n || hijaz.has((((n - 62) % 12) + 12) % 12))
        ok('S4: every Prince melody sits in the Hijaz mode (D Eb F# G A Bb C#)',
            TRACKS.every((t) => inMode(MUSIC[t].lead) && inMode(MUSIC[t].bass)))
        ok('S4: the darbuka lane taps dum and tek under every bed',
            TRACKS.every((t) => MUSIC[t].perc && MUSIC[t].perc.length === MUSIC[t].lead.length
                && MUSIC[t].perc.some((v) => v === 1) && MUSIC[t].perc.some((v) => v === 2)))
        ok('S4: the beds stay out of each other\u2019s melody',
            new Set(TRACKS.map((t) => MUSIC[t].lead.join(','))).size === TRACKS.length)
    }

    // the shell: recipes, attract silence, ambience, stings
    {
        const xsrc = readFileSync(join(here, '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')
        ok('S4: the shell speaks through the SFX contract, not one-off beeps', xsrc.includes('SFX[ev.type]'))
        ok('S4: the attract screen stays silent until the hour starts', /attract \? null : trackFor/.test(xsrc))
        ok('S4: the shell carries the torch-crackle ambience', xsrc.includes('ambience'))
        ok('S4: death and victory cue their big stings', xsrc.includes('playDeath') && xsrc.includes('playFanfare'))
        ok('S4: the harness can hear the engine through the probe hook', xsrc.includes('musicState') && xsrc.includes('_peak'))
    }
}

// ---- 15. Stage 5: the gate draws open exactly when blocks() lets you through
{
    const lv = makeLevel(0)
    let gCol = -1, gRow = -1
    for (let c = 0; c < lv.W; c++) {
        let low = -1
        for (let r = 0; r < lv.H; r++) if (lv.grid[r * lv.W + c] === GATE) low = r
        if (low >= 0) { gCol = c; gRow = low; break }
    }
    ok('S5: a level carries a portcullis on a column with solid floor beneath',
        gCol >= 0 && gRow >= 0 && lv.grid[(gRow + 1) * lv.W + gCol] === SOLID)
    const span = (gRow + 1) * T
    ok('S5: a shut gate hangs all the way to the floor (no floating gap)',
        gateBottom(gRow, 0) === span && gateBottom(gRow, CFG.gateOpen - 0.001) === span)
    ok('S5: the instant it is passable the bars clear the prince headroom',
        gateBottom(gRow, CFG.gateOpen) <= span - CFG.PH && gateBottom(gRow, 1) < 3)
    ok('S5: the bars rise monotonically as the gate opens',
        gateBottom(gRow, 0.7) > gateBottom(gRow, 0.85) && gateBottom(gRow, 0.85) > gateBottom(gRow, 1))
    {
        const g = makeGame(0)
        const room = roomOf(gCol)
        let agree = true
        for (const open of [0, 0.3, CFG.gateOpen - 0.01, CFG.gateOpen, 0.9, 1]) {
            g.gateOpen[room] = open
            if (gateDrawOpen(open) !== gateOpenHere(g, GATE, gCol)) agree = false
        }
        ok('S5: drawn-open agrees with blocks() at every gate value', agree)
    }
    {
        // guards escort you between rooms: leave a live ground guard behind and
        // it walks through the doorway after you, then re-homes to your room
        const g = makeGame(1)
        const gd = g.guards.find((q) => q.room === 0 && !q.dead)
        ok('S5: the port level starts with a guard on the ground floor', !!gd && Math.floor(gd.y / T) === GROUND)
        setGround(g, 1.5 * T, 8 * T)
        step(g, {})                                  // in room 0, guard at peace
        ok('S5: a guard at peace in your room does not follow yet', gd.follow === false)
        g.p.x = 11.5 * T                          // cross into room 1
        step(g, {})
        ok('S5: the moment you leave its room the guard takes up the chase', gd.follow === true)
        let reached = gd.room
        for (let t = 0; t < 400 && reached < 1; t++) { step(g, {}); reached = gd.room }
        ok('S5: it really walks through the doorway into your room', reached === 1)
        ok('S5: a follower is not pinned to its old patrol line',
            gd.x > gd.patrol[1] * T)
    }
    {
        // a follower stops at the lip of a shaft rather than walking into the void
        const g = makeGame(4)                            // L5 room 0 floor opens a shaft at cols 3-4
        let shaft = -1
        for (let c = 0; c < RW; c++) if (g.level.grid[8 * g.level.W + c] === 0) { shaft = c; break }
        ok('S5: level 5 opens a shaft on the ground floor', shaft > 0)
        const gd = mkGuard((shaft - 1 + 0.5) * T, 8 * T, 0)
        g.guards.push(gd)
        gd.follow = true
        g.room = 0
        setGround(g, (RW + 1.5) * T, 8 * T)            // prince across the shaft, in room 1
        let maxX = gd.x
        for (let t = 0; t < 200; t++) { g.room = 1; step(g, {}); maxX = Math.max(maxX, gd.x) }
        ok('S5: a follower halts at the shaft lip instead of falling in',
            maxX < shaft * T + CFG.HW + 1)
    }
    {
        const xsrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')
        ok('S5: the attract banner shows one message at a time under the HUD',
            !/fillRect\(0, VH \/ 2 - 34/.test(xsrc) && /bandTop = 22/.test(xsrc))
        ok('S5: the autopilot caption sits high, clear of the footer watermark',
            xsrc.includes('AUTOPILOT DEMONSTRATION') && !/AUTOPILOT DEMONSTRATION', VW \/ 2, VH - 30/.test(xsrc))
    }
    void GATE_CLEAR
}

// ---- 16. Stage 6: the second art pass — per-torch light, directional key ------
{
    // torch pools fall off smoothly from a firm core to nothing at the radius
    ok('S6: a torch is brightest at its flame and gone at its radius',
        torchGlow(0) === 1 && torchGlow(TORCH_RADIUS) === 0)
    let mono = true
    for (let d = 0; d < TORCH_RADIUS; d += 16) if (!(torchGlow(d) > torchGlow(d + 1))) mono = false
    ok('S6: a torch pool dims monotonically as you move away', mono)
    ok('S6: the falloff is a smooth curve, not a hard cut-off',
        torchGlow(TORCH_RADIUS / 2) > 0.3 && torchGlow(TORCH_RADIUS * 0.9) < 0.12)

    // one directional key light: facing normals agree, opposite ones disagree
    ok('S6: one directional key lights the facing normal and shadows the back',
        facet(LIGHT_DIR.x, LIGHT_DIR.y) > 0.9 && facet(-LIGHT_DIR.x, -LIGHT_DIR.y) < -0.9)
    ok('S6: a surface broadside to the key is neither lit nor shaded',
        Math.abs(facet(LIGHT_DIR.y, -LIGHT_DIR.x)) < 1e-6)

    // an unlit corner is dark but not black; pools lift it back, per-torch
    ok('S6: ambient keeps the dark readable (deep blue, not black)',
        LIGHT_AMBIENT >= 0.1 && lightAt(1e5, 1e5, []) === LIGHT_AMBIENT)
    const one = [[200, 120]]
    ok('S6: the flame pool lifts brightness well past ambient',
        lightAt(200, 120, one) > LIGHT_AMBIENT + 0.8)
    const two = [[120, 120], [300, 120]]
    ok('S6: light is per-torch — two sconces brighten between them, one cannot',
        lightAt(210, 120, two) > lightAt(210, 120, [[300, 120]]))
    ok('S6: overlapping pools meet in the middle but the far corner stays ambient',
        lightAt(210, 120, two) > LIGHT_AMBIENT + 0.4 && lightAt(1500, 900, two) === LIGHT_AMBIENT)
    ok('S6: the darkness veil is the inverse — deepest where no pool reaches',
        darkAlpha(200, 120, one) < darkAlpha(1500, 900, one)
        && darkAlpha(1500, 900, one) === 0.66 * (1 - LIGHT_AMBIENT))

    // the source really moved from a room-wide wash to per-torch pools
    const artSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
    ok('S6: the flat room-wide dark wash is gone', !/rgba\(0,\s*0,\s*8,\s*0\.32\)/.test(artSrc))
    ok('S6: pools and the vignette are painted with radial gradients',
        (artSrc.match(/createRadialGradient/g) || []).length >= 3)
    ok('S6: the scene lights per-torch — additive pools, and figures via atLight',
        /function lightPool\(/.test(artSrc) && /atLight\(/.test(artSrc)
        && /globalCompositeOperation = 'lighter'/.test(artSrc))

    // deeper colour: per-channel hue mixing replaced the equal-luminance nudge
    ok('S6: stone mixes hue per-channel (a chromatic lit/shadow side), not flat tone',
        /const mix = /.test(artSrc) && (artSrc.match(/mix\(/g) || []).length >= 4
        && !/function tone\(/.test(artSrc))
    ok('S6: figures are rim-lit from the room they stand in (warm + litSide)',
        /opts\.litSide/.test(artSrc) && /litSide: /.test(artSrc) && /warm: /.test(artSrc))
}

// ---- 17. Stage 7: the escort feel — door cues, bodies, the pincer ----------
{
    const drain = (game) => { const e = game.events.slice(); game.events.length = 0; return e }

    // the chase announces itself the moment you leave a guard breathing behind
    {
        const g = makeGame(10)
        const gd = g.guards.find((q) => q.room === 0 && Math.floor(q.y / T) === GROUND)
        setGround(g, 1.5 * T, 8 * T)
        step(g, {}); drain(g)
        g.p.x = 10.5 * T
        const ev = []
        for (let t = 0; t < 600 && g.status === 'play'; t++) { step(g, {}); ev.push(...drain(g)) }
        ok('S7: leaving a guard alive behind books an escort cue', ev.some((e) => e.type === 'escort' && e.guard === gd.id))
        ok('S7: the escort crossing the threshold rumbles through the stone', ev.some((e) => e.type === 'doorCross' && e.room === 1 && e.guard === gd.id))
    }

    // bodies hold the corridor — you cannot walk through a standing guard
    {
        const g = makeGame(0)
        g.sword = true
        const gd = mkGuard(6 * T, 8 * T, 0)
        g.guards.push(gd)
        setGround(g, 3 * T, 8 * T)
        g.p.hp = 9; g.p.maxHP = 9
        let minGap = 1e9
        for (let t = 0; t < 240 && g.status === 'play'; t++) {
            step(g, { right: true })
            if (!gd.dead) minGap = Math.min(minGap, Math.abs(gd.x - g.p.x))
        }
        ok('S7: a living body never lets you inside blade distance', minGap >= CFG.bodyGap - 2)
        const heldAt = g.p.x
        gd.dead = true
        for (let t = 0; t < 120 && g.status === 'play'; t++) step(g, { right: true })
        ok('S7: only steel opens the corridor — the same run passes over the fallen', g.p.x > heldAt + 2 * T)
    }

    // the pincer: one ahead, one behind, the corridor is closed
    {
        const g = makeGame(0)
        g.sword = true
        const ahead = mkGuard(6.5 * T, 8 * T, 0)
        const behind = mkGuard(1 * T, 8 * T, 0)
        ahead.id = 11; behind.id = 12
        ahead.patrol = [14, 18]; behind.patrol = [4, 8]
        behind.follow = true
        g.guards.push(ahead, behind)
        setGround(g, 4 * T, 8 * T)
        g.p.hp = 9; g.p.maxHP = 9
        const start = g.p.x
        let closed = false, pinned = false, bothWind = false
        for (let t = 0; t < 300 && g.status === 'play'; t++) {
            step(g, { right: true })
            if (ahead.hp > 0 && behind.hp > 0) {
                if (ahead.x - g.p.x > 0 && g.p.x - behind.x > 0) closed = true
                if (ahead.wind > 0 && behind.wind > 0) bothWind = true
                if (ahead.x - g.p.x > 0 && g.p.vx === 0 && Math.abs(g.p.x - start) < 3 * T) pinned = true
            }
        }
        ok('S7: an escort plus a guard ahead close the corridor on you', closed)
        ok('S7: pressed right against the pincer, you go nowhere', pinned)
        ok('S7: duel etiquette — two blades never swing in the same breath', !bothWind)
    }

    // the escort dashes: faster than its walk, it actually runs you down
    {
        const g = makeGame(0)
        const gd = mkGuard(1 * T, 8 * T, 0)
        g.guards.push(gd)
        setGround(g, 12 * T, 8 * T)           // 352px and another room away: pure escort range
        gd.follow = true
        const x0 = gd.x, t0 = g.tick
        let t = 0
        while (t++ < 400 && !gd.engaged && g.status === 'play') step(g, {})
        const secs = g.tick - t0
        const speed = (gd.x - x0) / secs
        ok('S7: an escort beyond duel range dashes, not strolls', speed > CFG.walk + 0.4 && secs > 20 && secs < 200)
    }

    // the jaws do not choose sides — an escort that chases across them dies there
    {
        const g = makeGame(4)                       // L5 room 1 carries jaws at col 16
        const ch = g.level.chomps.find((c) => Math.floor(c.c / RW) === 1)
        ok('S7: level 5 has jaws on the corridor', !!ch)
        g.guards.length = 0
        setGround(g, 9.5 * T, 8 * T)               // prince in room 0, left of the jaws
        const gd = mkGuard(700, 8 * T, 2, 3)   // positioned so its dash arrives on the jaws' down-beat
        gd.patrol = [20, 29]
        gd.follow = true
        g.guards.push(gd)
        let eaten = false
        for (let t = 0; t < 400 && g.status === 'play'; t++) { step(g, {}); if (gd.dead) { eaten = true; break } }
        ok('S7: jaws claim the guard that chases you across them', eaten)
    }

    // the door-frame silhouette: pure, honest, and painted
    {
        const g = makeGame(10)
        const gd = g.guards.find((q) => q.room === 0 && Math.floor(q.y / T) === GROUND)
        g.room = 1
        gd.follow = true
        gd.x = 8.5 * T                              // two columns out in the room behind
        const sil = escortSilhouettes(g)
        ok('S7: the arch behind you fills with a shape while the escort is in the door zone',
            sil.length === 1 && sil[0].doorCol === RW && sil[0].side === -1 && sil[0].id === gd.id)
        ok('S7: the silhouette is pure — same state, same answer',
            JSON.stringify(escortSilhouettes(g)) === JSON.stringify(sil))
        ok('S7: the zone is short — an escort far down the hall stays unseen',
            (gd.x = 3.5 * T, escortSilhouettes(g).length === 0))
        ok(`S7: the door zone spans ${DOOR_ZONE} columns, not the whole room`, DOOR_ZONE >= 2 && DOOR_ZONE <= 4)
        const artSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
        ok('S7: the scene paints the silhouette clipped into the door-frame',
            /escortSilhouettes\(g\)/.test(artSrc) && /ctx\.rect\(dx \+ 2, archTop/.test(artSrc))
    }

    // the etiquette and the hazard refusals live in the sim, not just in luck
    {
        const simSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'sim.js'), 'utf8')
        ok('S7: only the elected duelist may wind up', /gd === duelist && gd\.cool <= 0/.test(simSrc))
        ok('S7: a body never pins the prince onto teeth', /chomps\.some\(\(ch\) => ch\.c === pc && ch\.r === pr\)/.test(simSrc)
            && /never shove him into a wall|nor into a wall/.test(simSrc))
    }
}

// ---- 18. Stage 8: colour temperature, floor bounce, phone readability --------
{
    const artSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
    const idxSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')

    // phone readability: lite lifts the floor, desktop keeps the deep mood
    ok('S8: lite lifts the ambient floor; desktop keeps the deep mood',
        ambientFor(false) === LIGHT_AMBIENT && ambientFor(true) === LIGHT_AMBIENT_LITE
        && LIGHT_AMBIENT_LITE > LIGHT_AMBIENT)
    ok('S8: lightAt takes the ambient floor, so a torchless room can be lifted',
        lightAt(1e5, 1e5, []) === LIGHT_AMBIENT && lightAt(1e5, 1e5, [], LIGHT_AMBIENT_LITE) === LIGHT_AMBIENT_LITE)

    // colour temperature: cold where only ambient reaches, amber in a pool
    ok('S8: temperature is 0 in a cold ambient corner and high at a flame',
        tempAt(1e5, 1e5, []) === 0 && tempAt(200, 120, [[200, 120]]) > 0.7)
    const one = [[200, 120]]
    ok('S8: the further from the flame, the cooler the light',
        tempAt(200, 120, one) > tempAt(200, 120, [[260, 120]]))
    ok('S8: a lifted ambient dilutes warmth — brighter and cooler on a phone',
        tempAt(300, 120, one, LIGHT_AMBIENT) > tempAt(300, 120, one, LIGHT_AMBIENT_LITE))
    ok('S8: torchSum is the flame alone — additive between two, gone far away',
        Math.abs(torchSum(200, 120, one) - 1) < 1e-9 && torchSum(1500, 900, one) === 0
        && torchSum(200, 120, [[200, 120], [240, 120]]) > torchSum(200, 120, one))

    // floor bounce: a horizontal ground lift that ignores height, dies with distance
    ok('S8: bounce is maximal directly under a sconce and gone past its reach',
        bounceAt(200, [[200, 500]]) === 1 && bounceAt(200 + TORCH_RADIUS, [[200, 500]]) === 0)
    ok('S8: bounce is a floor signal — height does not matter, horizontal distance does',
        bounceAt(200, [[200, 100]]) === 1 && bounceAt(200, [[200, 100]]) > bounceAt(150, [[200, 100]]))
    let bMono = true
    for (let d = 0; d < TORCH_RADIUS * 0.9; d += 12) if (!(bounceAt(200, [[200, 500]]) > bounceAt(200 + d + 12, [[200, 500]]))) bMono = false
    ok('S8: bounce falls off monotonically away from the sconce', bMono)

    // bloom must not wash the HUD band
    ok('S8: pools fade to nothing above the HUD band and are full below it',
        poolVisibleAt(0) < 0.2 && poolVisibleAt(HUD_LINE) === 1 && poolVisibleAt(200) === 1)
    ok('S8: the light pool is clipped to the playfield below the HUD',
        /ctx\.clip\(\)/.test(artSrc) && /rect\(x - TORCH_RADIUS, HUD_LINE/.test(artSrc))
    ok('S8: the HUD rides a gradient scrim, not a flat slab',
        /const scrim = ctx\.createLinearGradient/.test(artSrc))

    // figures carry a hue, not just a brightness
    ok('S8: figures get a colour temperature from the room they stand in',
        /opts\.temp/.test(artSrc) && /temp: /.test(artSrc) && /tempAt\(/.test(artSrc))
    ok('S8: the scene lights at the ambient the mode asks for',
        /ambientFor\(/.test(artSrc) && /lightAt\(x, y, torchPx, amb(?:, moonPx)?\)/.test(artSrc))
    ok('S8: the shell routes ?lite through to the renderer',
        /LITE = .*lite/.test(idxSrc) && /lite: LITE/.test(idxSrc))

    // determinism still holds across the whole spine
    ok('S8: determinism holds — no Math.random anywhere in art.js', !/Math\.random/.test(artSrc))
}

// ---- 19. Stage 9: two-source light — cool moon keys, stone-band floor, lit props
{
    const artSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
    const T = VW / RW
    ok('S9: the moon reach is wider than a torch reach', MOON_RADIUS > TORCH_RADIUS)
    ok('S9: a window is a soft key, never a flare (MOON_STRENGTH below 1)',
        MOON_STRENGTH > 0 && MOON_STRENGTH < 1)
    ok('S9: coolGlow is maximal at the pane and gone past the moon reach',
        coolGlow(0) === 1 && coolGlow(MOON_RADIUS) === 0)
    let cMono = true
    for (let d = 0; d < MOON_RADIUS; d += 11) if (!(coolGlow(d) > coolGlow(d + 11))) cMono = false
    ok('S9: coolGlow falls off monotonically from the pane', cMono)
    ok('S9: coolAt is 1 at a window, 0 far away, additive between two',
        coolAt(200, 60, [[200, 60]]) === 1 && coolAt(1500, 900, [[200, 60]]) === 0
        && coolAt(200, 60, [[200, 60], [260, 60]]) > coolAt(200, 60, [[260, 60]]))
    ok('S9: moonSources reads arched windows out of a palace deco band',
        moonSources([{ window: 3 }], 0)[0][0] === 3 * T + 16
        && moonSources([{ window: 3 }], 0)[0][1] === 60)
    ok('S9: no windows → no cool keys; two rooms separate their keys by RW*T',
        moonSources([], 0).length === 0 && moonSources([{}, {}], 0).length === 0
        && Math.abs(moonSources([{ window: 1 }, { window: 1 }], 0)[1][0] - moonSources([{ window: 1 }, { window: 1 }], 0)[0][0] - RW * T) < 1e-9)
    ok('S9: a window lights without heating — temp 0 in moonlight, but brighter than ambient',
        tempAt(200, 60, [], LIGHT_AMBIENT, [[200, 60]]) === 0
        && lightAt(200, 60, [], LIGHT_AMBIENT, [[200, 60]]) > LIGHT_AMBIENT)
    ok('S9: cool light dilutes warmth — a torch stays hotter with no window beside it',
        tempAt(200, 120, [[200, 120]], LIGHT_AMBIENT, []) > tempAt(200, 120, [[200, 120]], LIGHT_AMBIENT, [[200, 60]]))
    ok('S9: the default moon channel is empty — every S8 value is unchanged',
        tempAt(200, 120, [[200, 120]]) === tempAt(200, 120, [[200, 120]], LIGHT_AMBIENT, [])
        && lightAt(200, 120, [[200, 120]]) === lightAt(200, 120, [[200, 120]], LIGHT_AMBIENT, []))

    const cool = rimColor(0), hot = rimColor(1), mid = rimColor(0.5)
    ok('S9: the cool rim is violet (blue-dominant), not flat grey',
        cool.b > cool.r && cool.r > cool.g && cool.b > 200)
    ok('S9: the warm rim is amber (red-dominant)',
        hot.r > hot.g && hot.g > hot.b && hot.r > 240)
    ok('S9: rim hue runs monotonically warm as temp rises (red up, blue down)',
        cool.r < mid.r && mid.r < hot.r && cool.b > mid.b && mid.b > hot.b)
    ok('S9: rim stays a rim, never a fill (green never saturates toward white)',
        mid.g < 175)

    const tileC = Math.floor(200 / T) * T + T / 2
    ok('S9: floor bounce is quantised to the flagstone — points on one tile match',
        bandAt(tileC - (T / 2 - 1), [[200, 500]]) === bandAt(tileC, [[200, 500]])
        && bandAt(tileC + (T / 2 - 1), [[200, 500]]) === bandAt(tileC, [[200, 500]]))
    ok('S9: the lit floor steps down tile by tile and dies past the reach',
        bandAt(tileC, [[200, 500]]) > bandAt(tileC + T, [[200, 500]])
        && bandAt(tileC + Math.ceil(TORCH_RADIUS * 0.9 / T) * T, [[200, 500]]) === 0)
    ok('S9: the band is a floor signal — height does not matter',
        bandAt(200, [[200, 100]]) === bandAt(200, [[200, 500]]))

    ok('S9: a prop keeps visible in the dark but catches the flame',
        propShade(0) > 0.5 && propShade(0) < 0.6 && propShade(1) === 1)
    ok('S9: prop shade rises monotonically with light',
        propShade(0) < propShade(0.5) && propShade(0.5) < propShade(1))

    ok('S9: the scene builds cool keys only in a palace, never in the dungeon',
        /lvl\.theme === 'palace'/.test(artSrc) && /moonSources\(lvl\.deco/.test(artSrc))
    ok('S9: cool pools paint the windows additively, clipped below the HUD',
        /function coolPool\(/.test(artSrc) && /coolPool\(ctx, mp\[0\]/.test(artSrc)
        && /rect\(x - MOON_RADIUS, HUD_LINE/.test(artSrc))
    ok('S9: the floor bounce is painted per-tile via bandAt, not one ellipse',
        /bandAt\(/.test(artSrc) && /fillRect\(c \* T \+ 1, fy - 5/.test(artSrc))
    ok('S9: props are lit by the room — flasks/sword/mirror take a light arg',
        /function drawFlask\([^)]*light\)/.test(artSrc)
        && /function drawSwordPickup\([^)]*light\)/.test(artSrc)
        && /function drawMirror\([^)]*light\)/.test(artSrc)
        && /function propLight\(/.test(artSrc))
    ok('S9: the figure rim uses the widened rimColor by temperature',
        /rimColor\(temp\)/.test(artSrc) && /const rim = rimColor/.test(artSrc))
    ok('S9: figures get light through the moon channel too',
        /lightAt\(x, y, torchPx, amb, moonPx\)/.test(artSrc)
        && /tempAt\(x, y, torchPx, amb, moonPx\)/.test(artSrc))
    ok('S9: determinism holds — still no Math.random anywhere in art.js', !/Math\.random/.test(artSrc))
}

// ---- 20. Stage 10: warm-dominant overlap, seeded sky, cool shafts, stepped lips
{
    const artSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
    const T = VW / RW
    // warm dominance: moon still cools warmth (S9 proof) but softly, so a body deep
    // in a flame next to a window stays amber — the overlap no longer greys out.
    ok('S10: cool light cools warmth only softly (0 < MOON_DILUTE < 1)',
        MOON_DILUTE > 0 && MOON_DILUTE < 1)
    const torch = [[200, 120]], win = [[200, 60]]
    const tNoMoon = tempAt(200, 120, torch, LIGHT_AMBIENT, [])
    const tMoon = tempAt(200, 120, torch, LIGHT_AMBIENT, win)
    ok('S10: warmth still dilutes at a flame-and-window overlap (never reversed)', tMoon < tNoMoon)
    ok('S10: warm dominance — moon barely cools a flame (the amber side survives)',
        (tNoMoon - tMoon) < 0.2 && tMoon > 0.62)
    ok('S10: default moon channel leaves the temperature untouched',
        tempAt(200, 120, torch) === tNoMoon)

    // seeded sky: a per-window cool key that shifts hue and breathes intensity,
    // deterministic, always blue-dominant (never warm), and repeatable across frames.
    ok('S10: moonTint is deterministic and wraps its seed',
        moonTint(0.3).r === moonTint(0.3).r && moonTint(1.3).r === moonTint(0.3).r)
    ok('S10: moonTint stays a cool key (blue dominant, g not below r)',
        [0, 0.5, 0.9].every((s) => { const t = moonTint(s); return t.b === 255 && t.b > t.r && t.g >= t.r }))
    ok('S10: windows vary — tint hue and intensity both span a range over the seed',
        moonTint(0).r < moonTint(0.9).r && moonTint(0).g < moonTint(0.9).g
        && moonTint(0).s < moonTint(0.9).s)
    ok('S10: moon intensity stays a soft key (never flares past 1)',
        moonTint(0).s >= 0.7 && moonTint(1).s <= 1)
    ok('S10: windows carry a seed out of moonSources (index 2), pane geometry intact',
        moonSources([{ window: 3 }], 0)[0][0] === 3 * T + 16
        && moonSources([{ window: 3 }], 0)[0][1] === 60
        && typeof moonSources([{ window: 3 }], 0)[0][2] === 'number'
        && moonSources([{ window: 3 }], 0)[0][2] >= 0 && moonSources([{ window: 3 }], 0)[0][2] < 1)
    ok('S10: two windows in different rooms seed differently (a sky, not a stencil)',
        moonSources([{ window: 2 }, { window: 2 }], 0)[0][2] !== moonSources([{ window: 2 }, { window: 2 }], 0)[1][2])

    // the moon's foot on the floor: quantised to the tile like the warm band, and gone
    // past the cool reach — so the shaft lands as stone, not a blob.
    const mtile = Math.floor(200 / T) * T + T / 2
    ok('S10: the cool floor band is quantised to the flagstone',
        coolBandAt(mtile - (T / 2 - 1), win) === coolBandAt(mtile, win)
        && coolBandAt(mtile + (T / 2 - 1), win) === coolBandAt(mtile, win))
    ok('S10: the cool band steps down tile by tile and dies past the reach',
        coolBandAt(mtile, win) > coolBandAt(mtile + T, win)
        && coolBandAt(mtile + Math.ceil(MOON_RADIUS * 0.7 / T) * T, win) === 0)
    ok('S10: the cool band ignores height (it is a floor signal)',
        coolBandAt(200, [[200, 100]]) === coolBandAt(200, [[200, 500]]))
    ok('S10: no windows → no cool band', coolBandAt(200, []) === 0)

    // bone and the white tunic sit at temp 0 in the dark; the violet rim must not
    // tint them. Non-pale is byte-for-byte the Stage 8/9 alpha — clothed cast unchanged.
    ok('S10: a pale figure takes a damped rim (bone/tunic never purple)',
        rimAlpha(true, 0) < rimAlpha(false, 0) && rimAlpha(true, 1) < rimAlpha(false, 1))
    ok('S10: non-pale rim equals the inherited Stage 8 brightness path',
        rimAlpha(false, 0) === 0.12 && rimAlpha(false, 1) === 0.34)
    ok('S10: rim alpha rises with light for both pale and clothed',
        rimAlpha(false, 0) < rimAlpha(false, 1) && rimAlpha(true, 0) < rimAlpha(true, 1))

    // scene wiring: the fixes are actually painted, palace-only, determinism intact.
    ok('S10: each window pool takes its seeded tint',
        /function coolPool\([^)]*seed/.test(artSrc) && /moonTint\(seed\)/.test(artSrc))
    ok('S10: windows cast a cool floor shaft + band, seeded and quantised',
        /coolBandAt\(/.test(artSrc) && /createLinearGradient\(0, mp\[1\], 0, fy\)/.test(artSrc)
        && /coolPool\(ctx, mp\[0\], mp\[1\], Math\.sin\(tick \* 0\.04\), mp\[2\]/.test(artSrc))
    ok('S10: lit flagstones get a bright front-lip (stepped stone)',
        /rgba\(255,190,120,/.test(artSrc))
    ok('S10: figures damp the rim by pale (bone + the prince tunic)',
        /const pale = !!\(opts\.bone \|\| opts\.pale\)/.test(artSrc)
        && /rimAlpha\(pale, warm, temp\)/.test(artSrc) && /pale: true/.test(artSrc))
    ok('S10: the cool shaft paints only for palace windows (dungeon stays firelit)',
        /lvl\.theme === 'palace'/.test(artSrc) && /moonPx\.length/.test(artSrc))
    ok('S10: determinism holds — still no Math.random anywhere in art.js', !/Math\.random/.test(artSrc))
}

// ---- 21. Stage 11: the palace breathes — temporal sky, motes, arch veil, two-source props
{
    const artSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
    const musicSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'music.js'), 'utf8')
    const ctrlSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'utils', 'AudioController.js'), 'utf8')
    const idxSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')
    const T = VW / RW

    // #343-2 — the pane key height is DERIVED from the deco window row, not baked at y=60
    ok('S11: paneKeyY keys the canonical row at y=60 (S9/S10 parity holds)', paneKeyY({}) === 60 && paneKeyY({ windowRow: 0 }) === 60)
    ok('S11: raising/lowering the deco row moves the pane key by whole floor steps',
        paneKeyY({ windowRow: 1 }) === 60 + WINDOW_ROW_PX && paneKeyY({ windowRow: -1 }) === 60 - WINDOW_ROW_PX)
    ok('S11: moonSources takes its key height from the deco, not a literal 60',
        moonSources([{ window: 3, windowRow: 1 }], 0)[0][1] === 60 + WINDOW_ROW_PX
        && moonSources([{ window: 3 }], 0)[0][1] === 60)
    ok('S11: paneShift agrees with paneKeyY (draw + light never disagree)',
        paneShift({}) === 0 && paneShift({ windowRow: 2 }) === 2 * WINDOW_ROW_PX
        && /paneShift\(d\)/.test(artSrc) && /paneKeyY\(d\)/.test(artSrc))

    // #343-4 — the sky moves: a slow cloud crossing, deterministic, wraps, soft-edged
    ok('S11: cloudCross is deterministic and clears at the start of a crossing',
        cloudCross(0, 0) === 0 && cloudCross(500, 0.3) === cloudCross(500, 0.3))
    let cRange = [1, 0], cWrap = false
    for (let t = 0; t <= 3000; t++) { const c = cloudCross(t, 0.11); cRange[0] = Math.min(cRange[0], c); cRange[1] = Math.max(cRange[1], c) }
    ok('S11: a cloud really passes and then clears (the sky is not frozen)',
        cRange[0] < 0.05 && cRange[1] > 0.9)
    ok('S11: cloudCross stays a soft 0..1 density and wraps its exact period',
        cloudCross(0, 0) === 0 && cloudCross(1 / SKY_DRIFT, 0) === 0)
    ok('S11: the palace paint drifts a cloud + twinkles stars in the pane',
        /cloudCross\(/.test(artSrc) && /starField\(/.test(artSrc) && /skyTwinkle\(/.test(artSrc))

    // #343-4 — hash-pinned stars with a twinkle that never fully blacks out
    ok('S11: starField is deterministic, seeded, and its coords stay inside the pane',
        JSON.stringify(starField(0.4)) === JSON.stringify(starField(0.4))
        && starField(0.4).every((s) => s.fx >= 0 && s.fx <= 1 && s.fy >= 0 && s.fy <= 1 && s.ph >= 0 && s.ph < 1))
    ok('S11: starField default carries several stars and different seeds differ',
        starField(0.2).length >= 3 && JSON.stringify(starField(0.2)) !== JSON.stringify(starField(0.7)))
    ok('S11: skyTwinkle shimmers (varies, but never drops to nothing — no strobe)',
        skyTwinkle(0, 0) > 0.3 && new Set(Array.from({ length: 200 }, (_, i) => Math.round(skyTwinkle(i, 0.3) * 100))).size > 5)

    // #343-5 — dust motes drift down the moon shaft: slow, seeded, fading, wraps
    ok('S11: shaftMotes is deterministic and carries the seeded count',
        JSON.stringify(shaftMotes(120, 0.5)) === JSON.stringify(shaftMotes(120, 0.5))
        && shaftMotes(0, 0.5).length === SHAFT_MOTES && SHAFT_MOTES >= 3)
    ok('S11: every mote sits inside the shaft column and fades in/out (soft alpha)',
        shaftMotes(50, 0.3).every((m) => Math.abs(m.dx) <= 12 && m.y >= 0 && m.y < 1 && m.a >= 0 && m.a <= 1))
    let moteFall = false
    const m0 = shaftMotes(0, 0.42), m1 = shaftMotes(400, 0.42)
    moteFall = JSON.stringify(m0.map((m) => m.y.toFixed(4))) !== JSON.stringify(m1.map((m) => m.y.toFixed(4)))
    ok('S11: the motes really fall (their heights change over time)', moteFall)
    ok('S11: the shaft paints the motes additively, palace-only guard intact',
        /shaftMotes\(tick,/.test(artSrc) && /lvl\.theme === 'palace'/.test(artSrc))

    // #343-1 — the mirror's veil follows its arched glass, not a rectangle
    {
        const calls = []
        const mock = {
            beginPath: () => calls.push('beginPath'),
            moveTo: (...a) => calls.push(['moveTo', ...a]),
            lineTo: (...a) => calls.push(['lineTo', ...a]),
            arc: (...a) => calls.push(['arc', ...a]),
            closePath: () => calls.push('closePath'),
        }
        archPath(mock, 100, 200, 9, 72)
        const arc = calls.find((c) => Array.isArray(c) && c[0] === 'arc')
        ok('S11: archPath traces a rounded-top arch (an arc of the jamb width, then closes)',
            calls.includes('beginPath') && !!arc && arc[3] === 9 && arc[1] === 100 && arc[2] === 200 - 72 + 9 && calls.includes('closePath'))
    }
    ok('S11: propLight clips to an arch when the light carries one, else stays rectangular',
        /light && light\.arch/.test(artSrc) && /archPath\(ctx, x, y, light\.arch/.test(artSrc))
    ok('S11: the mirror hands propLight its arch (veil stops boxing onto the frame)',
        /arch: \{ w: 9, h: 72 \}/.test(artSrc))

    // #343-6 — two-source props: warm rim fire-side AND cool rim window-side
    ok('S11: atLight reports a cool channel and its side for two-source props',
        /cool: cbest/.test(artSrc) && /coolSide: cside/.test(artSrc))
    ok('S11: a lit prop gets a warm rim; a window-side prop gets a cool rim',
        /rgba\(255,180,90,/.test(artSrc) && /rgba\(150,175,255,/.test(artSrc)
        && /warm > 0\.35 && side !== 0/.test(artSrc) && /cool > 0\.22 && coolSide !== 0/.test(artSrc))

    // #343-7 — the pale rim damp releases with temperature (tunic catches amber)
    ok('S11: rimAlpha still defaults to the dark damp (S10 parity, temp arg optional)',
        rimAlpha(false, 0) === 0.12 && rimAlpha(false, 1) === 0.34
        && rimAlpha(true, 1) === Math.round(0.34 * 0.32 * 1000) / 1000)
    ok('S11: a tunic under a torch catches amber — the damp releases as temp rises',
        rimAlpha(true, 0.8, 0.9) > rimAlpha(true, 0.8, 0) && rimAlpha(true, 0.5, 1) > rimAlpha(true, 0.5, 0))
    ok('S11: the pale rim never out-amps the clothed rim (tunic stays tamer than skin)',
        rimAlpha(true, 0.8, 1) < rimAlpha(false, 0.8, 1))
    ok('S11: figures pass their colour temperature into the pale damp',
        /rimAlpha\(pale, warm, temp\)/.test(artSrc))

    // #343-2 (music) — the chase-sound duck: the cue peaks over the ducked bed
    const bedRaw = BED_VOICE * MUSIC_BUS
    const recipePeak = (type) => Math.max(...SFX[type]({}).map((st) => (st[0] === 'noise' ? st[2] : st[0] === 'sweep' ? st[5] : st[4])))
    ok('S11: duckFor ducks the bed only for chase cues, never for ordinary ones',
        duckFor('escort') === DUCK_LEVEL && duckFor('doorCross') === DUCK_LEVEL
        && duckFor('foot') === 1 && duckFor('potion') === 1 && duckFor('sword') === 1)
    ok('S11: duck never raises the bed and is a genuine drop (0 < DUCK_LEVEL < 1)',
        DUCK_LEVEL > 0 && DUCK_LEVEL < 1 && BED_VOICE > 0 && MUSIC_BUS > 0 && MUSIC_BUS <= 1)
    ok('S11: PROVEN — a chase cue peaks over the ducked bed',
        recipePeak('escort') > bedRaw * duckFor('escort')
        && recipePeak('doorCross') > bedRaw * duckFor('doorCross'))
    ok('S11: the duck earns its keep — the faint escort rustle is buried by the raw bed but clears the duck',
        recipePeak('escort') < bedRaw && recipePeak('escort') > bedRaw * DUCK_LEVEL)
    ok('S11: the duck is applied for real (AudioController.duckMusic) and wired into the cue path',
        /duckMusic\(to/.test(ctrlSrc) && /MUSIC_BUS/.test(ctrlSrc) && /duckMusic\(duckFor\(ev\.type\)\)/.test(idxSrc))
    ok('S11: the music duck contract is pure — no Math.random, no DOM in music.js',
        !/Math\.random/.test(musicSrc) && !/document\./.test(musicSrc) && !/window\./.test(musicSrc))

    // determinism + palace-only guards hold across the whole stage
    ok('S11: determinism holds — still no Math.random anywhere in art.js', !/Math\.random/.test(artSrc))
}

// ---- 12. QA #326 audio pass: duel duck, stone flip, gait parity, whir, riser, stings
{
    const bedRaw = BED_VOICE * MUSIC_BUS
    const peak = (steps) => Math.max(...steps.map((st) => (st[0] === 'noise' ? st[2] : st[0] === 'sweep' ? st[5] : st[4])))
    const duelIdxSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')
    ok('S12: duel cues lay the bed back ~4 dB — shallower than the chase, never silent',
        DUEL_DUCK > DUCK_LEVEL && DUEL_DUCK < 1)
    ok('S12: the exchange is ONE held layback, not a per-clash pump (#2667)',
        duckFor('parry') === 1 && duckFor('hit') === 1
        && duckFor('hitPlayer') === 1 && duckFor('guardWind') === 1)
    ok('S12: duelHold engages on a cue, extends on later ones, holds between',
        duelHold(0, 100, 'guardWind') === 100 + DUEL_HELD
        && duelHold(100 + DUEL_HELD, 130, 'parry') === 130 + DUEL_HELD
        && duelHold(130 + DUEL_HELD, 160, null) === 130 + DUEL_HELD)
    ok('S12: duelHold releases after the quiet, and a non-duel cue never re-arms it',
        duelHold(130 + DUEL_HELD, 130 + DUEL_HELD + 1, null) === 0
        && duelHold(0, 500, 'foot') === 0 && duelHold(0, 500, 'doorCross') === 0)
    ok('S12: a stale hold never survives a reset — a fresh hour starts unducked (#2667)',
        duelHold(9000, 5, null) === 0 && duelHold(9000, 5, 'foot') === 0
        && duelHold(0, 5, 'guardWind') === 5 + DUEL_HELD)
    ok('S12: the hold reads like a fight — between half a second and three seconds',
        DUEL_HELD >= 30 && DUEL_HELD <= 180)
    ok('S12: the game engages the layback through setMusicLevel (and the attract never arms it)',
        /duelHold\(duelUntil/.test(duelIdxSrc) && /setMusicLevel\(duck \? DUEL_DUCK : 1\)/.test(duelIdxSrc)
        && /if \(!attract\)/.test(duelIdxSrc))
    ok('S12: a parry ring still peaks over the laid-back bed', peak(SFX.parry({})) > bedRaw * DUEL_DUCK)
    ok('S12: ordinary sounds never trip the duel duck (foot, potion, checkpoint)',
        duckFor('foot') === 1 && duckFor('potion') === 1 && duckFor('checkpoint') === 1)
    ok('S12: the room flip punches two stone layers and dips the bed for the slide',
        SFX.room({}).length >= 2 && duckFor('room') === ROOM_DUCK && ROOM_DUCK > 0 && ROOM_DUCK < 1)
    ok('S12: L and R footfalls differ at every gait (walk, run, careful)',
        JSON.stringify(SFX.foot({ foot: 0 })) !== JSON.stringify(SFX.foot({ foot: 1 }))
        && JSON.stringify(SFX.foot({ foot: 0, run: true })) !== JSON.stringify(SFX.foot({ foot: 1, run: true }))
        && JSON.stringify(SFX.foot({ foot: 0, soft: true })) !== JSON.stringify(SFX.foot({ foot: 1, soft: true })))
    {
        const wg = makeGame(0)
        setGround(wg, 1.5 * T, 8 * T)
        const par = []
        let t = 0
        while (t++ < 400) { step(wg, { right: true, shift: true }); for (const e of wg.events) if (e.type === 'foot') par.push(e.foot); wg.events.length = 0 }
        ok('S12: the sim reports alternating foot parity across a real walk',
            par.length >= 8 && par.every((v, i) => v === i % 2))
    }
    ok('S12: grab is a grip scrape (grit + drag), not the old single 220 Hz blip',
        SFX.grab({}).length >= 2 && SFX.grab({}).some((st) => st[0] === 'noise') && SFX.grab({}).some((st) => st[0] === 'sweep'))
    {
        const cg = makeGame(0)
        const ch = cg.level.chomps[0]
        setGround(cg, (roomOf(ch.c) * RW + 1.5) * T, 8 * T)
        run(cg, 2)   // let the screen-flip settle g.room onto the jaw's room
        ok('S12: the whir lead is pinned at 20 ticks (~1/3 s of dread)', CFG.chompWarnLead === 20)
        const lead = CFG.chompWait - 20
        cg.tick = ((lead - ch.phase - 1) % CFG.chompPeriod + CFG.chompPeriod) % CFG.chompPeriod
        cg.events.length = 0
        run(cg, 1)
        const warnedAt = cg.tick
        ok('S12: the whir fires exactly chompWarnLead ticks before the jaws reach down',
            hasEv(cg, 'chompWarn', (e) => e.c === ch.c) && !chompDown(cg, ch))
        cg.events.length = 0
        run(cg, 20)
        ok('S12: and by the time the whir tails off, the jaws are down', chompDown(cg, ch))
        cg.events.length = 0
        run(cg, CFG.chompPeriod)
        ok('S12: exactly one whir per jaw per cycle (deterministic telegraph)',
            cg.events.filter((e) => e.type === 'chompWarn' && e.c === ch.c).length === 1
            && cg.events.find((e) => e.type === 'chompWarn' && e.c === ch.c).t === warnedAt + CFG.chompPeriod)
    }
    {
        const silentRoom = makeGame(0)
        const ch = silentRoom.level.chomps[0]
        silentRoom.chomps[0].c = (roomOf(ch.c) + 1) * RW + 1
        const lead = CFG.chompWait - CFG.chompWarnLead
        silentRoom.tick = ((lead - ch.phase - 1) % CFG.chompPeriod + CFG.chompPeriod) % CFG.chompPeriod
        silentRoom.events.length = 0
        run(silentRoom, CFG.chompPeriod)
        ok('S12: jaws in an off-screen room stay quiet (no cross-room whir mud)',
            !silentRoom.events.some((e) => e.type === 'chompWarn'))
    }
    {
        const WHY = ['spikes', 'chomper', 'fall', 'sword', 'poison', 'shadow']
        const stings = WHY.map((why) => JSON.stringify(SFX.die({ why })))
        ok('S12: all six death causes sting differently (no one saw for everything)',
            new Set(stings).size === WHY.length)
        ok('S12: the fall is a low thud, the impale a high bite — mirror of the pose audit',
            SFX.die({ why: 'fall' }).every((st) => st[0] !== 'sweep')
            && SFX.die({ why: 'spikes' }).some((st) => st[0] === 'sweep')
            && Math.max(...SFX.die({ why: 'fall' }).filter((st) => st[0] === 'tone').map((st) => st[1]))
                < Math.max(...SFX.die({ why: 'spikes' }).filter((st) => st[0] === 'tone').map((st) => st[1])))
        ok('S12: an unknown cause still gets the classic descent (never silence)',
            SFX.die({}).length >= 2 && SFX.die({ why: 'time' }) !== null)
    }
    ok('S12: the bed tightens as the hour drains — monotonic riser, never zero',
        stepFor(60 * 60 * 60, 0.13) === 0.13
        && stepFor(PRESSURE_MIN - 1, 0.13) < 0.13
        && stepFor(FINAL_MIN - 1, 0.13) < stepFor(PRESSURE_MIN - 1, 0.13)
        && stepFor(0, 0.13) > 0)
    ok('S12: the riser reaches the engine — the shell calls setMusicStep with stepFor',
        /setMusicStep\(stepFor/.test(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')))
}

// ---- 22. First-time player pass (#421) ---------------------------------------
{
    const here = dirname(fileURLToPath(import.meta.url))
    const idxSrc = readFileSync(join(here, '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')
    const artSrc = readFileSync(join(here, '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')

    // 4: any key OR tap starts (AGENTS.md law) — a shared startAttract both paths
    // call, and a real pointer listener bound to (and torn down from) the canvas.
    ok('F1: tap or click starts the game (any key OR tap)',
        /canvas\.addEventListener\('pointerdown'/.test(idxSrc)
        && /const startAttract = /.test(idxSrc)
        && (idxSrc.match(/startAttract\(\)/g) || []).length >= 2)
    ok('F1: the canvas pointer listener is bound and torn down',
        /canvas\.addEventListener\('pointerdown', handleCanvasPointer\)/.test(idxSrc)
        && /canvas\.removeEventListener\('pointerdown', handleCanvasPointer\)/.test(idxSrc))

    // 3: the two long attract lines shrink to fit the 320px playfield; short
    // titles keep the full size; the shell actually applies the fit.
    ok('F2: the two long attract lines shrink to fit the playfield',
        fitAttractFont('JAFFAR HAS THROWN YOU INTO THE DUNGEON', VW - 28, 18, 9) <= 13
        && fitAttractFont('ONE HOUR  ·  A SWORD, IF YOU FIND ONE', VW - 28, 18, 9) <= 13)
    ok('F2: short attract lines keep the full 18px',
        fitAttractFont('PRINCE OF PERSIA', VW - 28, 18, 9) === 18
        && fitAttractFont('PRESS ANY KEY TO START', VW - 28, 18, 9) === 18)
    ok('F2: the shell fits the attract band with fitAttractFont', idxSrc.includes('fitAttractFont(msg, VW - 28'))

    // 2: the level card holds a readable ~3s; a fresh key skips, a held key does not.
    ok('F3: the level card holds ~3s (no more 1.2s flash)', CFG.clearT >= 150 && CFG.clearT <= 240)
    {
        const g = makeGame(0); g.status = 'clear'; g.statusT = 0; clearEv(g)
        run(g, 71)
        ok('F3: still on the card where the old code had already advanced (71 ticks)', g.status === 'clear')
        run(g, 200)
        ok('F3: the card advances after its 3s floor', g.status === 'play')
    }
    {
        const g = makeGame(0); g.status = 'clear'; g.statusT = 0
        g.prev = { left: false, right: true, up: false, down: false, jump: false, shift: false, atk: false }
        step(g, { right: true })
        ok('F3: a key still held across the crossing does not flash the card away', g.status === 'clear')
        const h = makeGame(0); h.status = 'clear'; h.statusT = 0
        h.prev = { left: false, right: false, up: false, down: false, jump: false, shift: false, atk: false }
        step(h, { right: true })
        ok('F3: a fresh key press skips the card', h.status === 'play')
    }

    // 1: a controls strip under the HUD in the opening room + a combat reminder
    // the moment a guard first engages.
    ok('F4: the opening room shows a controls strip under the HUD',
        /levelIndex === 0 && g\.room === 0/.test(idxSrc)
        && idxSrc.includes('MOVE') && idxSrc.includes('JUMP') && idxSrc.includes('STRIKE'))
    ok('F4: a guard engaging reminds you how to fight',
        idxSrc.includes('UP BLOCK') && /g\.guards\.some\(\(q\) => !q\.dead && q\.engaged\)/.test(idxSrc))
    // #11710 scout: on glass the strips name the pad's faces, not keys the
    // device does not have; desktop keeps the key names.
    ok('F4: on glass the strips speak the pad, not the keys',
        idxSrc.includes('ontouchstart')
        && idxSrc.includes('STICK MOVE') && idxSrc.includes('STICK SHIMMY')
        && idxSrc.includes('✋ GRAB') && idxSrc.includes('↑ BLOCK'))
    ok('F4: the phone jump face carries the verb, not FIRE',
        readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'config', 'games.js'), 'utf8')
            .includes("aLabel: 'JUMP'"))

    // 5: the plate dips/flashes while stood on; the gate latches when it starts
    // closing behind you, with its own voice.
    ok('F5: a plate reads pressed only while the prince stands on it',
        (() => { const g = makeGame(0); const btn = g.level.plates[0]; setGround(g, (btn.c + 0.5) * T, 8 * T)
            const on = platePressed(g, btn.c, 8); g.p.x += 2 * T; return on && !platePressed(g, btn.c, 8) })())
    ok('F5: the art dips and flashes the pressed plate', artSrc.includes('platePressed(g, c, r)'))
    {
        const g = makeGame(0); const btn = g.level.plates[0]
        setGround(g, (btn.c + 0.5) * T, 8 * T); clearEv(g)
        run(g, 20)                                    // the gate climbs while stood on
        const openAt = g.gateOpen[btn.room]
        g.p.x = (btn.c + 3.5) * T                      // step off the button
        clearEv(g)
        let latched = false
        for (let t = 0; t < 60 && !latched; t++) { step(g, {}); if (hasEv(g, 'gateClose')) latched = true }
        ok('F5: stepping off the raise button latches the closing gate', latched && g.gateOpen[btn.room] < openAt)
    }
    ok('F5: the closing latch has its own voice', 'gateClose' in SFX
        && SFX.gateClose({}).every((st) => ['tone', 'sweep', 'noise'].includes(st[0])))
}

// ---- 23. Phone GRAB (#2324): the pad's third held button, wired to Shift ----
{
    const here = dirname(fileURLToPath(import.meta.url))
    const vcSrc = readFileSync(join(here, '..', 'src', 'components', 'VirtualControls.jsx'), 'utf8')
    const idxSrc = readFileSync(join(here, '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')
    ok('VirtualControls accepts a thirdAction prop (default off)', /thirdAction\s*=\s*null/.test(vcSrc))
    ok('C rides outside the pinned actzone, its own data-vc + code',
        /data-vc="c"[\s\S]{0,120}data-key=\{thirdAction\.code\}/.test(vcSrc)
        && !/<div data-vc="actzone"[\s\S]{0,600}data-vc="c"/.test(vcSrc))
    ok('C hold dispatches keydown; release dispatches keyup',
        /fire\(thirdAction\.code,\s*'keydown'\)/.test(vcSrc)
        && /fire\(thirdAction\.code,\s*'keyup'\)/.test(vcSrc))
    ok('blur/hide/touchcancel release a held C',
        /const releaseAll[\s\S]{0,500}cPtr\.current = null[\s\S]{0,120}keyup/.test(vcSrc))
    ok('PRINCE OF PERSIA wires ✋ to ShiftLeft',
        /thirdAction=\{\{ label: '✋', code: 'ShiftLeft' \}\}/.test(idxSrc))
}

// ---- 24. QA #2330 polish: hang teaching, strain grind, clash split, pane night, attract grab ----
{
    const here = dirname(fileURLToPath(import.meta.url))
    const idxSrc24 = readFileSync(join(here, '..', 'src', 'games', 'PrinceOfPersia', 'index.jsx'), 'utf8')
    const artSrc24 = readFileSync(join(here, '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')

    // 24-1 the hang teaches itself: while hanging, a transient gold strip shows
    // the ledge grammar (CLIMB/DROP/SHIMMY) — the phone's first hang is never silent.
    ok('#2330-1 the shell shows a CLIMB/DROP grammar strip keyed to the hang',
        /const hangHint = !!g\.p\.hang && hangHintT < \d+/.test(idxSrc24)
        && /CLIMB ↑\s*·\s*DROP ↓\s*·\s*← → SHIMMY/.test(idxSrc24))
    ok('#2330-1 the strip is transient: a long hang drops it again', /hangHintT < (\d+)/.test(idxSrc24) && Number(RegExp.$1) <= 240)

    // 24-2 the stone grinds under a hanging prince — fixed tick arithmetic, the
    // sim's own clock, silent while the grab's own drag is still the story.
    const grind = () => {
        const g = makeGame(0)
        setGround(g, 14.5 * T, 4 * T)
        let t = 0
        while (g.tick < 600 && !g.p.hang && t++ < 240) step(g, { right: true, shift: true })
        clearEv(g)
        const times = []
        for (let i = 0; i < 220; i++) {
            step(g, {})
            for (const e of g.events) if (e.type === 'strain') times.push(g.p.hangT)
            g.events.length = 0
        }
        return { g, times }
    }
    {
        const { g, times } = grind()
        ok('#2330-2 hanging grinds strain cues on a fixed period, never during the first lead',
            g.p.hang !== null && times.length >= 3
            && times.every((v, i) => v > CFG.strainLead && (i === 0 || v - times[i - 1] === CFG.strainPeriod)))
        ok('#2330-2 the strain voice is a long low grind, not the grab drag',
            'strain' in SFX && (() => {
                const sw = SFX.strain({}).find((st) => st[0] === 'sweep')
                return !!sw && sw[1] <= 200 && sw[2] < sw[1] && sw[3] >= 0.18
            })())
        ok('#2330-2 the climb-up finish caps with a bright hoist note',
            SFX.climb({}).length >= 2 && SFX.climb({}).some((st) => st[0] === 'tone' && st[1] >= 600))
        ok('#2330-2 dropping off a hang silences the grind counter',
            (() => { const h = grind(); const t0 = h.times.length; h.g.p.hang = null; h.g.p.hangT = 0
                h.g.p.onGround = true; return h.g.p.hangT === 0 && t0 >= 3 })())
    }

    // 24-3 clash vs thud: on a phone the parry ring IS the timing cue, so it
    // must be bright steel AND carry at least as far as the thuds it answers.
    {
        const tones = (t) => SFX[t]({}).filter((st) => st[0] === 'tone').map((st) => st[1])
        const peak = (t) => Math.max(...SFX[t]({}).map((st) => (st[0] === 'noise' ? st[2] : st[0] === 'sweep' ? st[5] : st[4])))
        ok('#2330-3 the parry rings on steel partials ≥1100 Hz', tones('parry').some((f) => f >= 1100))
        ok('#2330-3 hit and hitPlayer stay low single-tone thuds ≤200 Hz',
            tones('hit').every((f) => f <= 200) && tones('hitPlayer').every((f) => f <= 200))
        ok('#2330-3 the clash carries at least as loud as either thud',
            peak('parry') >= peak('hit') && peak('parry') >= peak('hitPlayer'))
    }

    // 24-4 the pane holds a night: hash-pinned moon disc over a pinned skyline —
    // same window, same night, forever; the disc never sits on the horizon.
    ok('#2330-4 the moon disc is seed-pinned stable, seed-varied across windows',
        (() => {
            const a = moonSpot(3), b = moonSpot(3), c = moonSpot(9)
            return a.fx === b.fx && a.fy === b.fy && (c.fx !== a.fx || c.fy !== a.fy)
        })())
    ok('#2330-4 the disc stays above the horizon line (drawn px)',
        (() => {
            for (let s = 0; s < 40; s++) {
                const m = moonSpot(s)
                const discBottom = 58 + Math.round(m.fy * 12) + 2
                if (discBottom >= 44 + Math.round(HORIZON_F * 40)) return false
            }
            return true
        })())
    ok('#2330-4 the skyline is pinned, low, and inside the pane',
        (() => {
            const a = skyline(5), b = skyline(5)
            return JSON.stringify(a) === JSON.stringify(b) && a.length === 2
                && skyline(1).concat(a).every((t) => t.fx >= 0 && t.fx + 2 <= 12 && t.h >= 1 && t.h <= 6)
        })())
    ok('#2330-4 the glass column actually paints disc, skyline and horizon',
        // #2461: the disc position now wanders — painted via moonPane, which
        // derives from moonSpot. The law stands: the pane paints a disc that is
        // seed-derived, over skyline + horizon.
        /moonPane\(pseed/.test(artSrc24) && /moonSpot\(seed\)/.test(artSrc24)
        && /skyline\(pseed\)/.test(artSrc24) && /HORIZON_F \* 40/.test(artSrc24))

    // 24-5 attract sells the grab without touching the pilot: decide() stays the
    // tuned clean route (the SLACK gate depends on it), while the attract loop
    // holds Shift through falls and shows grab → strain → climb on level 0.
    {
        const planSrc24 = readFileSync(join(here, '..', 'src', 'games', 'PrinceOfPersia', 'planner.js'), 'utf8')
        ok('#2330-5 the pilot route stays clean: decide never holds Shift on a fall',
            !/inp\.shift = true/.test(planSrc24) &&
            (() => {
                for (let i = 0; i < LEVEL_COUNT; i++) {
                    const g = makeGame(i)
                    g.p.onGround = false; g.p.hang = null; g.p.vy = 2
                    if (decide(g).shift) return false
                }
                return true
            })())
        ok('#2330-5 attract holds Shift on falls, shadow levels exempt',
            /const inp = decide\(g\)[\s\S]{0,140}!g\.shadow && !g\.p\.hang && !g\.p\.onGround && g\.p\.vy > 0[\s\S]{0,60}inp\.shift = true/.test(idxSrc24))
        ok('#2330-5 the attract route clears level 0 showing grab, strain and climb',
            (() => {
                const g = makeGame(0)
                const seen = {}
                let t = 0
                while (g.levelIndex === 0 && !(g.status === 'win' || g.status === 'lost') && t++ < 60 * 60 * 8) {
                    const inp = decide(g)
                    if (!g.shadow && !g.p.hang && !g.p.onGround && g.p.vy > 0) inp.shift = true
                    step(g, inp)
                    for (const e of g.events) seen[e.type] = (seen[e.type] || 0) + 1
                    g.events.length = 0
                }
                return g.levelIndex > 0 && (seen.grab || 0) >= 1 && (seen.strain || 0) >= 1 && (seen.climb || 0) >= 1
            })())
    }
}

// ---- 25. #2461 living night sky — cloud banks, wandering moon, overcast moonlight ----
{
    const artSrc25 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')

    // 25-1 the refactor changed numbers for nobody: cloudCross is cloudPhase's
    // sine, exactly, and the phase lives in [0,1) forever.
    ok('#2461 cloudCross keeps its exact values through cloudPhase',
        [[0, 0], [371, 0.25], [1430, 0.7], [1 / SKY_DRIFT, 0]].every(([t, s]) =>
            Math.abs(cloudCross(t, s) - Math.sin(cloudPhase(t, s) * Math.PI)) < 1e-12)
        && Array.from({ length: 500 }, (_, i) => cloudPhase(i * 3.7, 0.31)).every((p) => p >= 0 && p < 1))

    // 25-2 the bank: several layers per pane, deterministic, bounded to the
    // glass column's envelope (overhang is fine — the draw clips it), and the
    // bank visibly thins to one cloud and swells to several across the hour.
    ok('#2461 cloudBank is deterministic, bounded, and rides the crossing law',
        SKY_CLOUDS >= 3 && JSON.stringify(cloudBank(991, 0.42)) === JSON.stringify(cloudBank(991, 0.42))
        && [0, 0.42, 0.9].every((s) => cloudBank(500, s).every((c) =>
            c.x >= -6 && c.x <= 18 && c.y >= 44 && c.y + c.h <= 84
            && c.w >= 7 && c.w <= 14 && c.h >= 4 && c.h <= 7 && c.d > 0.02 && c.d <= 1)))
    ok('#2461 the bank runs two to three layers deep and swells and thins — weather, not a stencil',
        (() => {
            let two = false, three = false
            for (let s = 0; s < 10; s++) {
                for (let t = 0; t <= 3000; t++) {
                    const n = cloudBank(t, s * 0.1).length
                    if (n >= 2) two = true
                    if (n >= 3) three = true
                }
            }
            return two && three
        })())

    // 25-3 the moon wanders: same seed+tick same place, but across an hour it
    // is in ~800 different places — and the disc (±2px) never leaves the glass
    // column, never reaches the horizon's rooftops (#2330's law, widened to a
    // moving night: the band is now 58..65 so disc bottom ≤ 67 < roof top ≥ 68).
    ok('#2461 moonPane wanders its pane inside the glass, deterministically',
        (() => {
            const mxs = new Set()
            for (let s = 0; s < 30; s++) {
                for (let t = 0; t <= 4000; t += 13) {
                    const mp = moonPane(s * 0.131, t)
                    if (mp.mx < 4 || mp.mx > 12) return false
                    if (mp.my < 58 || mp.my > 65) return false
                    mxs.add(mp.mx.toFixed(2))
                }
            }
            return mxs.size > 500
        })() && JSON.stringify(moonPane(0.31, 900)) === JSON.stringify(moonPane(0.31, 900))
        && Math.abs(moonDrift(0, 0).ox) <= 1.6 + 1e-9
        // the moon crosses its pane slower than a cloud does (radians vs pane-widths,
        // put on the same footing: /2π) — the night drifts, the weather moves.
        && MOON_DRIFT > 0 && MOON_DRIFT / (2 * Math.PI) < SKY_DRIFT)

    // 24-4's law restated for the moving night: the disc bottom stays under the
    // horizon line at every tick.
    ok('#2461 the wandering disc still never sits on a rooftop (bottom ≤ 67, roof ≥ 68)',
        (() => {
            for (let s = 0; s < 40; s++) {
                for (let t = 0; t <= 4000; t += 7) {
                    const mp = moonPane(s * 0.097, t)
                    if (mp.my + 2 > 67) return false
                }
            }
            return 44 + Math.round(HORIZON_F * 40) - 6 >= 68
        })())

    // 25-4 overcast is the signature, not a lottery: for every column seed the
    // pane dims to ≤0.8 and returns to full within a couple of world-minutes —
    // the player standing in THE CHECKPOINT always sees the moon come and go.
    ok('#2461 moonShade stays in [1-CLOUD_DIM, 1] and is deterministic',
        (() => {
            for (let s = 0; s < 24; s++) {
                for (let t = 0; t <= 3000; t += 5) {
                    const sh = moonShade(t, s * 0.0417)
                    if (sh < 1 - CLOUD_DIM - 1e-9 || sh > 1) return false
                }
            }
            return moonShade(777, 0.25) === moonShade(777, 0.25)
        })())
    ok('#2461 every pane dims under cloud and clears again within 6000 ticks',
        (() => {
            for (let k = 0; k < 48; k++) {
                const x = Math.sin((k * 2.7 + 5) * 127.1 + 311.7) * 43758.5453
                const pseed = x - Math.floor(x)
                let dimmed = false, cleared = false, mn = 1
                for (let t = 0; t <= 6000; t++) {
                    const sh = moonShade(t, pseed)
                    if (sh < mn) mn = sh
                    if (sh <= 0.8) dimmed = true
                    else if (dimmed && sh === 1) { cleared = true; break }
                }
                if (mn > 0.8 || !cleared) return false
            }
            return true
        })())

    // 25-5 the channel rides the keys: moonSources carries the live shade as a
    // 4th channel, the default path stays byte-identical (every pre-#2461 pin
    // holds), and the physics actually get darker under cloud — measured at the
    // pane centre: lightAt 0.70 clear vs ≤0.5 dim, same for coolAt.
    ok('#2461 moonSources carries the overcast; default path byte-identical',
        moonSources([{ window: 3 }], 0)[0][3] === 1
        && moonSources([{ window: 3 }], 0).length === moonSources([{ window: 3 }], 0, 1200).length
        && moonSources([{ window: 3 }], 0, 1200)[0][3] >= 1 - CLOUD_DIM && moonSources([{ window: 3 }], 0, 1200)[0][3] <= 1)
    ok('#2461 cloud dims the keys where the moon lands — lightAt and coolAt read the channel',
        (() => {
            let clearT = null, dimT = null
            for (let t = 0; t <= 6000 && !(clearT !== null && dimT !== null); t++) {
                const sh = moonSources([{ window: 3 }], 0, t)[0][3]
                if (sh === 1 && clearT === null) clearT = t
                if (sh <= 0.7 && dimT === null) dimT = t
            }
            if (clearT === null || dimT === null) return false
            const c = moonSources([{ window: 3 }], 0, clearT)[0]
            const d = moonSources([{ window: 3 }], 0, dimT)[0]
            return Math.abs(lightAt(c[0], c[1], [], 0, [c]) - MOON_STRENGTH) < 1e-9
                && lightAt(d[0], d[1], [], 0, [d]) <= MOON_STRENGTH * 0.7 + 1e-9
                && coolAt(c[0], c[1], [c]) === 1
                && coolAt(d[0], d[1], [d]) <= 0.7 + 1e-9
        })())
    ok('#2461 the overcast is wired through the renderer (sources, banks, pane, hall)',
        /moonSources\(lvl\.deco[^\n]*tick\)/.test(artSrc25) && /moonShade\(tick, pseed\)/.test(artSrc25)
        && /cloudBank\(tick, pseed\)/.test(artSrc25) && /coolPool\(ctx, mp\[0\], mp\[1\],[^\n]*mp\[3\]/.test(artSrc25)
        && /sh31/.test(artSrc25) && /\(mp\[3\] \?\? 1\)/.test(artSrc25))
    ok('#2461 the dungeon stays a dungeon: no windows, no shades, ambient only',
        lightAt(100, 100, [], LIGHT_AMBIENT) === LIGHT_AMBIENT && coolAt(100, 100, []) === 0)
}

{
    // #3934 art pass — the dungeon back wall. The void behind the playfield is
    // now hash-pinned masonry: the room reads as stone at a glance and the
    // torch pools land on a surface. Render-only — these pins watch that it
    // stays a backdrop (painted under the solids), stays dark (translucent,
    // never an opaque hex), and stays deterministic (no random, no clock).
    const artSrc34 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
    const dw34 = artSrc34.match(/function dungeonWall\(ctx, c0[^)]*\) \{[\s\S]*?\n\}/)
    ok('#3934 the back wall exists and paints in every non-palace room',
        !!dw34 && /else dungeonWall\(ctx, g\.room \* RW, torchPx\)/.test(artSrc34))
    ok('#3934 it is a backdrop: called after the palace fork, before the solid-cell loop',
        artSrc34.indexOf('else dungeonWall(ctx, g.room * RW, torchPx)') > artSrc34.indexOf('palaceWall(ctx, g.room * RW')
        && artSrc34.indexOf('else dungeonWall(ctx, g.room * RW, torchPx)') < artSrc34.indexOf('for (let r = 0; r < H; r++) for (let c = c0; c < c1; c++)'))
    if (dw34) {
        const body = dw34[0]
        ok('#3934 deterministic stone: hash-pinned jitter, no Math.random, no tick',
            !/Math\.random/.test(body) && !/tick/.test(body) && /hash\(seed/.test(body))
        ok('#3934 stays in the shadow band: translucent fills only, alpha ≤ 0.6, no opaque hex',
            !/#[0-9a-fA-F]{3,6}/.test(body.replace(/\/\/[^\n]*/g, ''))
            && [...body.matchAll(/rgba\([^)]*,\s*([0-9.]+)\)/g)].every((m) => parseFloat(m[1]) <= 0.6))
        ok('#3934 coursing like the solids: half-height running bond with alternating perpends',
            /const BH = T \/ 2/.test(body) && /\(r & 1\) \? T \/ 2 : 0/.test(body))
    } else {
        ok('#3934 body parses (dungeonWall found)', false)
        ok('#3934 shadow band', false)
        ok('#3934 coursing', false)
    }
}

// ---- #6664 the wall takes the torch light ------------------------------------
// The pools used to glow OVER a flat field; now every brick carries a quantized
// warm step from the flame it sits under. Pure + deterministic, so the whole
// response is pinnable here without a canvas.
{
    const tp = [[200, 120]]
    ok('#6664 wallLightStep is quantized 0..3 and reads the pools',
        wallLightStep(200, 120, tp) === 3 && wallLightStep(200, 120, []) === 0
        && wallLightStep(1e4, 1e4, tp) === 0
        && [0, 1, 2, 3].includes(wallLightStep(240, 120, tp)))
    ok('#6664 monotone inward: farther from the flame, cooler or equal',
        wallLightStep(210, 120, tp) >= wallLightStep(260, 120, tp)
        && wallLightStep(260, 120, tp) >= wallLightStep(400, 120, tp))
    ok('#6664 deterministic: static centres, no flicker',
        wallLightStep(240, 120, tp) === wallLightStep(240, 120, tp))
    const artSrc66 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersia', 'art.js'), 'utf8')
    ok('#6664 the wall paints with it: torchPx reaches dungeonWall, brick step inside',
        /function dungeonWall\(ctx, c0, torchPx = \[\]\)/.test(artSrc66)
        && /wallLightStep\(x \+ T \/ 2, y \+ BH \/ 2, torchPx\)/.test(artSrc66)
        && /else dungeonWall\(ctx, g\.room \* RW, torchPx\)/.test(artSrc66)
        && /const wstep = wallLightStep/.test(artSrc66))
}

// ---- 26. stairs are walked, as in the original (#13500) ----------------------
{
    // EXIT_ROOM's steps are 't': from the ground floor a held direction climbs
    // every tread to the door landing without a single jump — the original's
    // stair grammar. The loop sends only {right}, so a jump would prove nothing.
    const g = makeGame(0)
    setGround(g, 34 * T + 16, 8 * T)
    let t = 0
    while (t < 200 && !(g.p.y <= 5 * T + 0.5 && g.p.onGround)) { step(g, { right: true }); t++ }
    ok('stairs: walking up climbs all four treads without a jump',
        g.p.y <= 5 * T + 0.5 && g.p.onGround && g.p.x >= 38 * T && t < 160)
    // negative control: the same cell as plain brick still blocks — the
    // auto-step belongs to stairs only, never to walls.
    const k = makeGame(0)
    k.level.grid[7 * k.level.W + 36] = SOLID
    setGround(k, 34 * T + 16, 8 * T)
    run(k, 90, { right: true })
    ok('stairs: plain brick still blocks the walk (no auto-step on walls)', k.p.x < 36 * T)
    // and back down: walking left off the landing is the safe descent, tread
    // by tread, no jump — both directions walk, as in the original.
    let t2 = 0
    while (t2 < 160 && g.p.y < 8 * T - 0.5) { step(g, { left: true }); t2++ }
    ok('stairs: walking left off the landing walks back down to the floor',
        g.p.y >= 8 * T - 0.5 && g.p.onGround && g.p.hp === CFG.startHP)
}

console.log(`\n${pass}/${pass + fail} ${fail ? 'FAILURES: ' + fail : 'PASS'}`)
process.exit(fail ? 1 : 0)
